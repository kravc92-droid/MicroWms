import { Component, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { RequestsService } from '../requests.service';
import { extractError } from '../../shared/error';
import { ToastService, Toasts } from '../../shared/toast';
import { AuthService } from '../../core/auth/auth.service';
import { Permissions } from '../../core/permissions';
import { RequestSummary, RequestStatus, RequestPriority } from '../../core/models/api';
import {
  requestStatusLabels,
  requestStatusClass,
  priorityLabels,
  priorityClass,
  deadlineText,
} from '../../shared/labels';

type ChipKey = 'new' | 'mine' | 'awaiting' | 'overdue' | 'all' | 'archive';

const ARCHIVE_STATUSES = ['Delivered', 'Cancelled'];

@Component({
  selector: 'app-request-list',
  imports: [FormsModule, RouterLink, Toasts],
  template: `
    <app-toasts />
    <div class="page-head">
      <div>
        <h2>{{ title() }}</h2>
        @if (mode() === 'queue') {
          <p class="muted">Новые заявки появляются здесь сразу после отправки инициатором</p>
        }
      </div>
      @if (auth.has(Permissions.RequestsCreate)) {
        <a routerLink="/requests/new" class="btn">+ Новая заявка</a>
      }
    </div>

    <div class="chips">
      @for (c of visibleChips(); track c.key) {
        <button class="chip" [class.active]="chip() === c.key" (click)="setChip(c.key)">
          {{ c.label }}
          <span class="count">{{ counts()[c.key] ?? 0 }}</span>
        </button>
      }
    </div>

    <div class="filters mb">
      <input
        type="search"
        placeholder="Номер, наименование"
        [(ngModel)]="search"
        (ngModelChange)="reloadDebounced()"
        style="max-width: 18rem"
      />
      <select [(ngModel)]="priority" (ngModelChange)="reload()" style="max-width: 10rem">
        <option [ngValue]="null">Любой приоритет</option>
        @for (p of priorityKeys; track p) {
          <option [ngValue]="p">{{ priorityLabels[p] }}</option>
        }
      </select>
    </div>

    <div class="request-table">
      <table class="data">
        <thead>
          <tr>
            <th>Номер</th>
            <th>Наименование</th>
            <th>Инициатор</th>
            <th>Статус</th>
            <th>Приоритет</th>
            <th>Позиции</th>
            <th>Нужно к</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.id) {
            <tr>
              <td><a [routerLink]="['/requests', r.id]">{{ r.number }}</a></td>
              <td class="title-cell">{{ r.title }}</td>
              <td>{{ r.createdByName ?? '—' }}</td>
              <td><span class="tag" [class]="statusClass(r.status)">{{ statusLabel(r.status) }}</span></td>
              <td><span class="tag" [class]="priorityClass(r.priority)">{{ priorityLabels[r.priority] ?? r.priority }}</span></td>
              <td>{{ r.activeItemsCount }} / {{ r.itemsCount }}</td>
              <td [class]="'dl ' + deadline(r.requiredByDate).cls">{{ deadline(r.requiredByDate).text }}</td>
              <td>
                @if (mode() === 'queue' && auth.has(Permissions.PurchasingTake) && canTake(r)) {
                  <button class="btn small" [disabled]="takingId() === r.id" (click)="take(r)">
                    {{ takingId() === r.id ? '…' : 'Взять в работу' }}
                  </button>
                } @else {
                  <a [routerLink]="['/requests', r.id]" class="btn link">Открыть</a>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="muted" style="text-align:center; padding:2rem">Заявок нет</td></tr>
          }
        </tbody>
      </table>

      <div class="cards mobile-only">
        @for (r of rows(); track r.id) {
          <div class="request-card">
            <div class="row" style="justify-content: space-between">
              <a [routerLink]="['/requests', r.id]" class="number">{{ r.number }}</a>
              <span class="tag" [class]="priorityClass(r.priority)">{{ priorityLabels[r.priority] ?? r.priority }}</span>
            </div>
            <div class="rc-title">{{ r.title }}</div>
            <div class="muted">
              {{ statusLabel(r.status) }} · {{ r.activeItemsCount }}/{{ r.itemsCount }} позиций ·
              <span [class]="'dl ' + deadline(r.requiredByDate).cls">{{ deadline(r.requiredByDate).text }}</span>
            </div>
            <div class="muted">{{ r.createdByName ?? '' }}</div>
            @if (mode() === 'queue' && auth.has(Permissions.PurchasingTake) && canTake(r)) {
              <button class="btn full" [disabled]="takingId() === r.id" (click)="take(r)">Взять в работу</button>
            }
          </div>
        } @empty {
          <p class="muted" style="text-align:center">Заявок нет</p>
        }
      </div>
    </div>

    @if (total() > pageSize) {
      <div class="row mb" style="margin-top: 0.75rem">
        <button class="btn secondary small" [disabled]="page <= 1" (click)="go(page - 1)">← Назад</button>
        <span class="muted">Стр. {{ page }} из {{ totalPages() }}</span>
        <button class="btn secondary small" [disabled]="page >= totalPages()" (click)="go(page + 1)">Вперёд →</button>
      </div>
    }
  `,
  styles: [
    `
      .page-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
      .filters { display: flex; gap: 0.5rem; flex-wrap: wrap; }
      .title-cell { max-width: 22rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dl.red { color: var(--danger); font-weight: 600; }
      .dl.amber { color: var(--warn); }
      .dl.muted { color: var(--muted); }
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
      .btn.full { justify-content: center; margin-top: 0.4rem; }
      .mobile-only { display: none; }
      @media (max-width: 760px) {
        .desktop-only { display: none; }
        .mobile-only { display: block; }
        table.data { display: none; }
      }
      .request-table table.data { display: table; }
      @media (max-width: 760px) {
        .request-table table.data { display: none; }
      }
    `,
  ],
})
export class RequestList {
  private readonly api = inject(RequestsService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly priorityLabels = priorityLabels;
  protected priorityClass = (p: RequestPriority): string => priorityClass[p] ?? 'gray';
  protected readonly priorityKeys = Object.keys(priorityLabels) as RequestPriority[];
  protected readonly Permissions = Permissions;
  protected readonly pageSize = 50;
  protected page = 1;

  readonly mode = signal<'mine' | 'queue'>('mine');
  readonly rows = signal<RequestSummary[]>([]);
  readonly allRows = signal<RequestSummary[]>([]);
  readonly total = signal(0);
  readonly counts = signal<Record<string, number>>({});
  readonly chip = signal<ChipKey>('new');

  private readonly activeStatus = (s: string) => !ARCHIVE_STATUSES.includes(s);
  readonly takingId = signal<string | null>(null);

  search = '';
  priority: RequestPriority | null = null;

  private debounceHandle: ReturnType<typeof setTimeout> | null = null;

  private readonly queueChips: { key: ChipKey; label: string }[] = [
    { key: 'new', label: 'Новые' },
    { key: 'mine', label: 'Мои в работе' },
    { key: 'awaiting', label: 'Ожидают поставки' },
    { key: 'overdue', label: 'Просроченные' },
    { key: 'all', label: 'Активные' },
    { key: 'archive', label: 'Архив' },
  ];

  private readonly mineChips: { key: ChipKey; label: string }[] = [
    { key: 'all', label: 'Активные' },
    { key: 'archive', label: 'Архив' },
  ];

  readonly visibleChips = computed(() =>
    this.mode() === 'queue' ? this.queueChips : this.mineChips,
  );

  readonly title = computed(() =>
    this.mode() === 'mine' ? 'Мои заявки' : 'Очередь закупок',
  );

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  constructor() {
    this.mode.set((this.route.snapshot.data['mode'] as 'mine' | 'queue') ?? 'mine');
    this.chip.set(this.mode() === 'mine' ? 'all' : 'new');
    this.load();
  }

  setChip(key: ChipKey): void {
    this.chip.set(key);
    this.page = 1;
    this.applyChip();
  }

  reload(): void {
    this.page = 1;
    this.load();
  }

  reloadDebounced(): void {
    if (this.debounceHandle) clearTimeout(this.debounceHandle);
    this.debounceHandle = setTimeout(() => this.reload(), 350);
  }

  go(p: number): void {
    this.page = p;
    this.load();
  }

  private applyChip(): void {
    const meId = this.auth.meId();
    const key = this.chip();
    const rows = this.allRows();
    const filtered = rows.filter((r) => {
      switch (key) {
        case 'new':
          return r.status === 'Approved' && !r.assignedBuyerId;
        case 'mine':
          return r.assignedBuyerId === meId && this.activeStatus(r.status);
        case 'awaiting':
          return ['PartiallyOrdered', 'Ordered', 'PartiallyDelivered'].includes(r.status);
        case 'overdue': {
          const dl = deadlineText(r.requiredByDate);
          return dl.cls === 'red' && this.activeStatus(r.status);
        }
        case 'archive':
          return !this.activeStatus(r.status);
        default:
          return this.activeStatus(r.status);
      }
    });
    this.rows.set(filtered);
    this.total.set(filtered.length);
  }

  private load(): void {
    const filter = {
      search: this.search || null,
      priority: this.priority,
      page: 1,
      pageSize: 200,
    };
    const request$ =
      this.mode() === 'mine' ? this.api.mine(filter) : this.api.queue(filter);

    request$.subscribe({
      next: (res) => {
        this.allRows.set(res.items ?? []);
        this.computeCounts(res.items ?? []);
        this.applyChip();
      },
      error: (err: unknown) => this.toast.error(extractError(err), 'Ошибка загрузки'),
    });
  }

  private computeCounts(rows: RequestSummary[]): void {
    const meId = this.auth.meId();
    const counts: Record<string, number> = {
      new: rows.filter((r) => r.status === 'Approved' && !r.assignedBuyerId).length,
      mine: rows.filter((r) => r.assignedBuyerId === meId && this.activeStatus(r.status)).length,
      awaiting: rows.filter((r) =>
        ['PartiallyOrdered', 'Ordered', 'PartiallyDelivered'].includes(r.status),
      ).length,
      overdue: rows.filter((r) => {
        const dl = deadlineText(r.requiredByDate);
        return dl.cls === 'red' && this.activeStatus(r.status);
      }).length,
      all: rows.filter((r) => this.activeStatus(r.status)).length,
      archive: rows.filter((r) => !this.activeStatus(r.status)).length,
    };
    this.counts.set(counts);
  }

  take(r: RequestSummary): void {
    this.takingId.set(r.id);
    this.api.takeInWork(r.id).subscribe({
      next: () => {
        this.takingId.set(null);
        this.toast.success(`Заявка ${r.number} взята в работу`);
        this.load();
      },
      error: (err: unknown) => {
        this.takingId.set(null);
        this.toast.error(extractError(err));
      },
    });
  }

  canTake(r: RequestSummary): boolean {
    return r.status === 'Approved' && !r.assignedBuyerId;
  }

  statusLabel(s: string): string {
    return requestStatusLabels[s as RequestStatus] ?? s;
  }
  statusClass(s: string): string {
    return requestStatusClass[s as RequestStatus] ?? 'gray';
  }
  deadline(d: string): { text: string; cls: string } {
    return deadlineText(d);
  }
}
