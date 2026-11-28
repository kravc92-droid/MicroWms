import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { RequestsService } from '../requests.service';
import { RequestDetail, RequestPriority } from '../../core/models/api';
import { priorityLabels } from '../../shared/labels';
import { extractError } from '../../shared/error';
import { ToastService } from '../../shared/toast';
import { UNITS } from '../../shared/units';

interface ItemRow {
  url: string;
  name: string;
  code: string;
  quantity: number | null;
  unit: string;
  note: string;
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function storeHost(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.includes('://') ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

@Component({
  selector: 'app-request-form',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h2>{{ isEdit ? 'Редактирование заявки' : 'Новая заявка' }}</h2>
        @if (isEdit) {
          <p class="muted">{{ number() || 'Черновик' }} · правка состава позиций</p>
        }
      </div>
    </div>

    <div class="card">
      <h3>Основное</h3>
      <div class="form-grid">
        <label class="field">
          Название
          <input type="text" [(ngModel)]="title" placeholder="Например: Расходники для сварочного участка" />
        </label>
        <div class="field-row">
          <label class="field">
            Приоритет
            <select [(ngModel)]="priority">
              @for (p of priorityKeys; track p) {
                <option [value]="p">{{ priorityLabels[p] }}</option>
              }
            </select>
          </label>
          <label class="field">
            Нужно к дате
            <input type="date" [(ngModel)]="requiredBy" />
          </label>
        </div>
      </div>
    </div>

    <div class="card">
      <h3>Позиции</h3>
      @for (row of items(); track $index; let i = $index) {
        <div class="item-block">
          <div class="item-head">
            <span class="item-no">{{ i + 1 }}</span>
            @if (items().length > 1) {
              <button class="btn ghost small danger-text" (click)="removeItem(i)">Удалить</button>
            }
          </div>
          <label class="field">
            Ссылка на товар
            <input type="url" [(ngModel)]="row.url" placeholder="https://www.ozon.ru/product/..." />
          </label>
          @if (host(row.url); as h) {
            <p class="hint ok">Магазин: {{ h }}. Закупщик закажет именно этот товар.</p>
          }
          <div class="field-row">
            <label class="field grow">
              Наименование
              <input type="text" [(ngModel)]="row.name" placeholder="Что нужно закупить" />
            </label>
            <label class="field qty">
              Количество
              <input type="number" min="0.001" [(ngModel)]="row.quantity" />
            </label>
            <label class="field unit">
              Ед.
              <select [(ngModel)]="row.unit">
                @for (u of unitOptions(row); track u) {
                  <option [value]="u">{{ u }}</option>
                }
              </select>
            </label>
          </div>
          <label class="field">
            Комментарий для закупщика
            <input type="text" [(ngModel)]="row.note" placeholder="Необязательно" />
          </label>
        </div>
      }
      <button class="btn secondary" (click)="addItem()">+ Добавить позицию</button>

      @if (error(); as e) {
        <p class="form-error">{{ e }}</p>
      }

      <div class="actions">
        <button class="btn" [disabled]="busy()" (click)="save()">
          {{ busy() ? 'Сохранение…' : 'Сохранить' }}
        </button>
        <button class="btn secondary" (click)="cancel()">Отмена</button>
      </div>
    </div>
  `,
  styles: [
    `
      .page-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
      .form-grid { display: flex; flex-direction: column; gap: 0.75rem; max-width: 40rem; }
      .field-row { display: flex; gap: 0.75rem; }
      .grow { flex: 1; }
      .qty { width: 7rem; }
      .unit { width: 5rem; }
      .item-block {
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 0.85rem 1rem;
        margin-bottom: 0.75rem;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }
      .item-head { display: flex; justify-content: space-between; align-items: center; }
      .item-no {
        width: 1.5rem; height: 1.5rem;
        border-radius: 50%;
        background: var(--primary-soft);
        color: var(--primary);
        font-size: 0.8rem;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .hint { margin: -0.3rem 0 0; font-size: 0.8rem; }
      .hint.ok { color: var(--success); }
      .danger-text { color: var(--danger); }
      .btn.ghost.danger-text:hover { background: var(--danger-soft); }
      .form-error { color: var(--danger); }
      .actions { display: flex; gap: 0.5rem; margin-top: 0.75rem; }
      @media (max-width: 640px) {
        .field-row { flex-direction: column; gap: 0.6rem; }
        .qty, .unit { width: 100%; }
      }
    `,
  ],
})
export class RequestForm {
  private readonly api = inject(RequestsService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly priorityLabels = priorityLabels;
  protected readonly priorityKeys = Object.keys(priorityLabels) as RequestPriority[];
  protected readonly host = storeHost;
  protected readonly units = UNITS;

  protected unitOptions(row: ItemRow): string[] {
    const current = row.unit?.trim();
    if (current && !this.units.includes(current)) return [...this.units, current];
    return this.units;
  }

  isEdit = false;
  requestId: string | null = null;

  readonly number = signal('');
  readonly title = signal('');
  priority: RequestPriority = 'Normal';
  requiredBy = formatDate(new Date());
  readonly items = signal<ItemRow[]>([this.emptyRow()]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit = true;
      this.requestId = id;
      this.api.byId(id).subscribe({
        next: (r: RequestDetail) => {
          this.number.set(r.number);
          this.title.set(r.title);
          this.priority = r.priority;
          this.requiredBy = r.requiredByDate.split('T')[0];
          this.items.set(
            r.items.length
              ? r.items.map((i) => ({
                  url: i.url ?? '',
                  name: i.name,
                  code: i.code ?? '',
                  quantity: i.quantity,
                  unit: i.unit,
                  note: i.note ?? '',
                }))
              : [this.emptyRow()],
          );
        },
        error: (err: unknown) => this.toast.error(extractError(err)),
      });
    }
  }

  private emptyRow(): ItemRow {
    return { url: '', name: '', code: '', quantity: 1, unit: 'шт', note: '' };
  }

  addItem(): void {
    this.items.update((rows) => [...rows, this.emptyRow()]);
  }

  removeItem(index: number): void {
    this.items.update((rows) => rows.filter((_, i) => i !== index));
  }

  save(): void {
    if (this.busy()) return;
    const rows = this.items().filter((r) => r.name.trim().length > 0);
    if (!this.title().trim() || rows.length === 0) {
      this.error.set('Укажите название и хотя бы одну позицию с наименованием.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const itemRows = rows.map((r) => ({
      name: r.name.trim(),
      code: r.code?.trim() || null,
      url: r.url?.trim() || null,
      quantity: Number(r.quantity ?? 0),
      unit: r.unit?.trim() || 'шт',
      note: r.note?.trim() || null,
    }));
    const requiredByDate = (this.requiredBy || formatDate(new Date())).split('T')[0];

    const call$: Observable<unknown> = this.isEdit
      ? this.api.update(this.requestId!, {
          requestId: this.requestId!,
          title: this.title().trim(),
          priority: this.priority,
          requiredByDate,
          items: itemRows,
        })
      : this.api.create({
          title: this.title().trim(),
          priority: this.priority,
          requiredByDate,
          items: itemRows,
        });

    call$.subscribe({
      next: (res) => {
        const id = this.isEdit ? this.requestId : (res as { id: string })?.id;
        this.toast.success('Заявка сохранена');
        void this.router.navigate(['/requests', id]);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(extractError(err));
      },
    });
  }

  cancel(): void {
    void this.router.navigate(['/requests/mine']);
  }
}
