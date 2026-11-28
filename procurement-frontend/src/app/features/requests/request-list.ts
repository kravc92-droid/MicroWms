import { Component, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { RequestsService } from '../requests.service';
import { RequestSummary, RequestStatus, RequestPriority, PagedResult } from '../../core/models/api';
import {
  requestStatusLabels,
  requestStatusSeverity,
  priorityLabels,
  prioritySeverity,
} from '../../shared/labels';
import { extractError } from '../../shared/error';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

const statusOptions = Object.entries(requestStatusLabels).map(([value, label]) => ({ label, value }));
const priorityOptions = Object.entries(priorityLabels).map(([value, label]) => ({ label, value }));

@Component({
  selector: 'app-request-list',
  imports: [DatePipe, ToastModule, FormsModule, TableModule, TagModule, ButtonModule, SelectModule, InputTextModule, RouterLink],
  template: `
    <p-toast />
    <h2>{{ title() }}</h2>
    <div class="filters">
      <input
        pInputText
        placeholder="Поиск по номеру или названию"
        [(ngModel)]="search"
        (ngModelChange)="reloadDebounced()"
      />
      <p-select
        [options]="statusOptions"
        placeholder="Статус"
        [showClear]="true"
        [(ngModel)]="status"
        (ngModelChange)="reload()"
      />
      <p-select
        [options]="priorityOptions"
        placeholder="Приоритет"
        [showClear]="true"
        [(ngModel)]="priority"
        (ngModelChange)="reload()"
      />
    </div>
    <p-table
      [value]="rows()"
      [lazy]="true"
      [loading]="loading()"
      [totalRecords]="total()"
      [paginator]="true"
      [rows]="pageSize"
      (onLazyLoad)="onLazyLoad($event)"
      dataKey="id"
    >
      <ng-template #header>
        <tr>
          <th>Номер</th>
          <th>Название</th>
          <th>Статус</th>
          <th>Приоритет</th>
          <th>Позиции</th>
          <th>Создана</th>
          <th>Нужно к дате</th>
        </tr>
      </ng-template>
      <ng-template #body let-row>
        <tr>
          <td><a [routerLink]="['/requests', row.id]">{{ row.number }}</a></td>
          <td>{{ row.title }}</td>
          <td><p-tag [value]="statusLabel(row.status)" [severity]="statusSeverity(row.status)" /></td>
          <td><p-tag [value]="priorityLabel(row.priority)" [severity]="prioritySeverity(row.priority)" /></td>
          <td>{{ row.activeItemsCount }} / {{ row.itemsCount }}</td>
          <td>{{ row.createdAtUtc | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}</td>
          <td>{{ row.requiredByDate | date: 'dd.MM.yyyy' }}</td>
        </tr>
      </ng-template>
      <ng-template #emptymessage>
        <tr><td colspan="7">Заявок нет</td></tr>
      </ng-template>
    </p-table>
  `,
  styles: [
    `
      .filters {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 1rem;
        flex-wrap: wrap;
      }
      a {
        color: var(--p-primary-color);
      }
    `,
  ],
})
export class RequestList {
  private readonly api = inject(RequestsService);
  private readonly toast = inject(MessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly statusOptions = statusOptions;
  protected readonly priorityOptions = priorityOptions;
  protected readonly pageSize = 20;

  readonly mode = signal<'mine' | 'queue'>('mine');
  readonly rows = signal<RequestSummary[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);

  readonly search = signal('');
  readonly status = signal<RequestStatus | null>(null);
  readonly priority = signal<RequestPriority | null>(null);

  private page = 1;
  private debounceHandle: ReturnType<typeof setTimeout> | null = null;

  readonly title = computed(() => (this.mode() === 'mine' ? 'Мои заявки' : 'Общая очередь'));

  constructor() {
    this.mode.set((this.route.snapshot.data['mode'] as 'mine' | 'queue') ?? 'mine');
    this.reload();
  }

  reload(): void {
    this.page = 1;
    this.load();
  }

  reloadDebounced(): void {
    if (this.debounceHandle) clearTimeout(this.debounceHandle);
    this.debounceHandle = setTimeout(() => this.reload(), 400);
  }

  onLazyLoad(event: { first?: number }): void {
    this.page = Math.floor((event.first ?? 0) / this.pageSize) + 1;
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    const request$ =
      this.mode() === 'mine'
        ? this.api.mine({
            search: this.search() || null,
            status: this.status(),
            priority: this.priority(),
            page: this.page,
            pageSize: this.pageSize,
          })
        : this.api.queue({
            search: this.search() || null,
            status: this.status(),
            priority: this.priority(),
            page: this.page,
            pageSize: this.pageSize,
          });

    request$.subscribe({
      next: (res: PagedResult<RequestSummary>) => {
        this.rows.set(res.items ?? []);
        this.total.set(res.total ?? 0);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.toast.add({ severity: 'error', summary: 'Ошибка загрузки', detail: extractError(err), life: 6000 });
      },
    });
  }

  statusLabel(s: string): any {
    return requestStatusLabels[s as RequestStatus] ?? s;
  }
  statusSeverity(s: string): any {
    return requestStatusSeverity[s as RequestStatus] ?? 'secondary';
  }
  priorityLabel(p: string): any {
    return priorityLabels[p as RequestPriority] ?? p;
  }
  prioritySeverity(p: string): any {
    return prioritySeverity[p as RequestPriority] ?? 'secondary';
  }
}
