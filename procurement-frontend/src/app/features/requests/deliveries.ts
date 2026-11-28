import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { catchError, forkJoin, map, of } from 'rxjs';
import { RequestsService } from '../requests.service';
import { extractError } from '../../shared/error';
import { ToastService, Toasts } from '../../shared/toast';
import { ItemDto, RequestDetail } from '../../core/models/api';

interface DeliveryRow {
  requestId: string;
  requestNumber: string;
  requestTitle: string;
  item: ItemDto;
  overdue: boolean;
}

@Component({
  selector: 'app-deliveries',
  imports: [RouterLink, DatePipe, Toasts],
  template: `
    <app-toasts />
    <div class="page-head">
      <div>
        <h2>Поставки</h2>
        <p class="muted">Заказанные позиции, которых ждём от поставщиков</p>
      </div>
    </div>

    <div class="chips">
      @for (c of chips; track c.key) {
        <button class="chip" [class.active]="chip() === c.key" (click)="setChip(c.key)">
          {{ c.label }}
          <span class="count">{{ counts()[c.key] ?? 0 }}</span>
        </button>
      }
    </div>

    <div class="request-table">
      <table class="data">
        <thead>
          <tr>
            <th>Заявка</th>
            <th>Позиция</th>
            <th>Поставщик</th>
            <th>№ заказа</th>
            <th>Ожидается</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.item.id) {
            <tr>
              <td>
                <a [routerLink]="['/requests', row.requestId]">{{ row.requestNumber }}</a>
                <div class="muted ellipsis">{{ row.requestTitle }}</div>
              </td>
              <td>
                {{ row.item.name }}
                <div class="muted">{{ row.item.quantity }} {{ row.item.unit }}</div>
              </td>
              <td>{{ row.item.supplier }}</td>
              <td>{{ row.item.supplierOrderNo ?? '—' }}</td>
              <td>
                @if (row.item.expectedDeliveryDate) {
                  <span [class]="'dl ' + (row.overdue ? 'red' : '')">
                    {{ row.item.expectedDeliveryDate | date: 'dd.MM.yyyy' }}
                  </span>
                } @else {
                  <span class="muted">—</span>
                }
              </td>
              <td>
                <button class="btn small success" [disabled]="deliveringId() === row.item.id" (click)="deliver(row)">
                  {{ deliveringId() === row.item.id ? '…' : 'Поставлено' }}
                </button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="muted" style="text-align:center; padding:2rem">Ожидаемых поставок нет</td></tr>
          }
        </tbody>
      </table>

      <div class="cards mobile-only">
        @for (row of rows(); track row.item.id) {
          <div class="request-card">
            <div class="row" style="justify-content: space-between">
              <a [routerLink]="['/requests', row.requestId]" class="number">{{ row.requestNumber }}</a>
              @if (row.item.expectedDeliveryDate) {
                <span class="tag" [class]="row.overdue ? 'red' : 'gray'">
                  {{ row.item.expectedDeliveryDate | date: 'dd.MM.yyyy' }}
                </span>
              }
            </div>
            <div class="rc-title">{{ row.item.name }}</div>
            <div class="muted">
              {{ row.item.quantity }} {{ row.item.unit }}
              @if (row.item.supplier) { · {{ row.item.supplier }} }
              @if (row.item.supplierOrderNo) { · № {{ row.item.supplierOrderNo }} }
            </div>
            <button class="btn full success" [disabled]="deliveringId() === row.item.id" (click)="deliver(row)">
              {{ deliveringId() === row.item.id ? '…' : 'Поставлено' }}
            </button>
          </div>
        } @empty {
          <p class="muted" style="text-align:center">Ожидаемых поставок нет</p>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .page-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
      .ellipsis { max-width: 16rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dl.red { color: var(--danger); font-weight: 600; }
      .btn.full { justify-content: center; margin-top: 0.4rem; }
      .request-card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 0.9rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        margin-bottom: 0.75rem;
      }
      .rc-title { font-weight: 600; }
      .number { font-weight: 700; color: var(--muted); }
      .mobile-only { display: none; }
      @media (max-width: 760px) {
        table.data { display: none; }
        .mobile-only { display: block; }
      }
    `,
  ],
})
export class Deliveries {
  private readonly api = inject(RequestsService);
  private readonly toast = inject(ToastService);

  readonly rows = signal<DeliveryRow[]>([]);
  readonly counts = signal<Record<string, number>>({});
  readonly chip = signal<'expected' | 'overdue' | 'all'>('expected');
  readonly deliveringId = signal<string | null>(null);

  readonly chips: { key: 'expected' | 'overdue' | 'all'; label: string }[] = [
    { key: 'expected', label: 'Ожидаются' },
    { key: 'overdue', label: 'Просроченные' },
    { key: 'all', label: 'Все' },
  ];

  constructor() {
    this.load();
  }

  setChip(key: 'expected' | 'overdue' | 'all'): void {
    this.chip.set(key);
    this.applyChip();
  }

  private all: DeliveryRow[] = [];

  private load(): void {
    this.api.queue({ page: 1, pageSize: 100 }).subscribe({
      next: (res) => {
        const inFlight = (res.items ?? []).filter((r) =>
          ['PartiallyOrdered', 'Ordered', 'PartiallyDelivered'].includes(r.status),
        );
        if (inFlight.length === 0) {
          this.all = [];
          this.recount();
          this.applyChip();
          return;
        }
        type DetailResult = { d: RequestDetail | null; error: unknown };
        forkJoin<DetailResult[]>(
          inFlight.map((r) =>
            this.api.byId(r.id).pipe(
              map((d) => ({ d, error: null }) as DetailResult),
              catchError((err: unknown) => of<DetailResult>({ d: null, error: err })),
            ),
          ),
        ).subscribe({
          next: (results) => {
            const rows: DeliveryRow[] = [];
            for (const result of results) {
              if (result.error || !result.d) continue;
              rows.push(...this.flatten(result.d));
            }
            this.all = rows;
            this.recount();
            this.applyChip();
          },
          error: (err: unknown) => this.toast.error(extractError(err)),
        });
      },
      error: (err: unknown) => this.toast.error(extractError(err)),
    });
  }

  private flatten(r: RequestDetail): DeliveryRow[] {
    return r.items
      .filter((item) => item.status === 'Ordered')
      .map((item) => ({
        requestId: r.id,
        requestNumber: r.number,
        requestTitle: r.title,
        item,
        overdue: item.expectedDeliveryDate ? new Date(item.expectedDeliveryDate) < new Date() : false,
      }));
  }

  private recount(): void {
    this.counts.set({
      expected: this.all.length,
      overdue: this.all.filter((row) => row.overdue).length,
      all: this.all.length,
    });
  }

  private applyChip(): void {
    const key = this.chip();
    this.rows.set(this.all.filter((row) => (key === 'all' ? true : key === 'overdue' ? row.overdue : !row.overdue)));
  }

  deliver(row: DeliveryRow): void {
    this.deliveringId.set(row.item.id);
    this.api.markDelivered(row.requestId, row.item.id).subscribe({
      next: () => {
        this.deliveringId.set(null);
        this.toast.success(`«${row.item.name}» отмечена поставленной`);
        this.load();
      },
      error: (err: unknown) => {
        this.deliveringId.set(null);
        this.toast.error(extractError(err));
      },
    });
  }
}
