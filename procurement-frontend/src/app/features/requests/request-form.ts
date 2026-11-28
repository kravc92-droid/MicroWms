import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CardModule } from 'primeng/card';
import { RequestsService } from '../requests.service';
import { RequestDetail, RequestPriority } from '../../core/models/api';
import { priorityLabels } from '../../shared/labels';

const priorityOptions = Object.entries(priorityLabels).map(([value, label]) => ({ label, value }));

interface ItemRow {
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

@Component({
  selector: 'app-request-form',
  imports: [
    FormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    SelectModule,
    DatePickerModule,
    CardModule,
  ],
  template: `
    <h2>{{ isEdit ? 'Редактирование заявки' : 'Новая заявка' }}</h2>
    <p-card>
      <div class="grid">
        <label>Название</label>
        <input pInputText [(ngModel)]="title" />
        <label>Приоритет</label>
        <p-select [options]="priorityOptions" [(ngModel)]="priority" optionLabel="label" optionValue="value" />
        <label>Нужно к дате</label>
        <p-datepicker [(ngModel)]="requiredBy" [dateFormat]="'dd.mm.yy'" [showIcon]="true" />
      </div>

      <h3>Позиции</h3>
      <table class="items">
        <thead>
          <tr>
            <th>Наименование</th>
            <th>Код</th>
            <th>Кол-во</th>
            <th>Ед.</th>
            <th>Примечание</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (row of items(); track $index) {
            <tr>
              <td><input pInputText [(ngModel)]="row.name" /></td>
              <td><input pInputText [(ngModel)]="row.code" /></td>
              <td><p-inputnumber [(ngModel)]="row.quantity" [min]="0.001" /></td>
              <td><input pInputText [(ngModel)]="row.unit" /></td>
              <td><input pInputText [(ngModel)]="row.note" /></td>
              <td><p-button icon="pi pi-trash" severity="danger" [text]="true" (onClick)="removeItem($index)" /></td>
            </tr>
          }
        </tbody>
      </table>
      <p-button label="Добавить позицию" icon="pi pi-plus" [text]="true" (onClick)="addItem()" />

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <div class="actions">
        <p-button label="Сохранить" [loading]="busy()" (onClick)="save()" />
        <p-button label="Отмена" severity="secondary" [text]="true" (onClick)="cancel()" />
      </div>
    </p-card>
  `,
  styles: [
    `
      .grid {
        display: grid;
        grid-template-columns: 10rem 1fr;
        gap: 0.5rem 1rem;
        align-items: center;
        max-width: 40rem;
      }
      .items input {
        width: 100%;
      }
      table.items {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 0.5rem;
      }
      table.items th,
      table.items td {
        padding: 0.35rem;
        text-align: left;
      }
      .error {
        color: var(--p-red-500);
      }
      .actions {
        display: flex;
        gap: 0.5rem;
        margin-top: 1rem;
      }
    `,
  ],
})
export class RequestForm {
  private readonly api = inject(RequestsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly priorityOptions = priorityOptions;
  isEdit = false;
  requestId: string | null = null;

  readonly title = signal('');
  readonly priority = signal<RequestPriority>('Normal');
  readonly requiredBy = signal<Date>(new Date());
  readonly items = signal<ItemRow[]>([{ name: '', code: '', quantity: 1, unit: 'шт', note: '' }]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit = true;
      this.requestId = id;
      this.api.byId(id).subscribe({
        next: (r: RequestDetail) => {
          this.title.set(r.title);
          this.priority.set(r.priority);
          const [y, m, d] = r.requiredByDate.split('-').map(Number);
          this.requiredBy.set(new Date(y, m - 1, d));
          this.items.set(
            r.items.map((i) => ({
              name: i.name,
              code: i.code ?? '',
              quantity: i.quantity,
              unit: i.unit,
              note: i.note ?? '',
            })),
          );
        },
      });
    }
  }

  addItem(): void {
    this.items.update((rows) => [...rows, { name: '', code: '', quantity: 1, unit: 'шт', note: '' }]);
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
      quantity: Number(r.quantity ?? 0),
      unit: r.unit?.trim() || 'шт',
      note: r.note?.trim() || null,
    }));
    const requiredByDate = formatDate(this.requiredBy() ?? new Date());

    const call$: Observable<unknown> = this.isEdit
      ? this.api.update(this.requestId!, {
          requestId: this.requestId!,
          title: this.title().trim(),
          priority: this.priority(),
          requiredByDate,
          items: itemRows,
        })
      : this.api.create({
          title: this.title().trim(),
          priority: this.priority(),
          requiredByDate,
          items: itemRows,
        });

    call$.subscribe({
      next: (res: unknown) => {
        const id =
          this.isEdit
            ? this.requestId
            : (res as { id: string })?.id;
        this.router.navigate(['/requests', id]);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(extractError(err as never));
      },
    });
  }

  cancel(): void {
    void this.router.navigate(['/requests/mine']);
  }
}

export function extractError(err: { error?: { detail?: string; title?: string; errors?: Record<string, string[]> } }): string {
  const detail = err?.error?.detail;
  if (detail) return detail;
  const errors = err?.error?.errors;
  if (errors) {
    const first = Object.values(errors)[0];
    if (first && first[0]) return first[0];
  }
  return err?.error?.title ?? 'Не удалось выполнить операцию';
}
