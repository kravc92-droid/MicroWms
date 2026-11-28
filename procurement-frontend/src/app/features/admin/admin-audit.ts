import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminService } from '../admin.service';
import { AdminNav } from './admin-nav';
import { extractError } from '../../shared/error';
import { ToastService, Toasts } from '../../shared/toast';
import { AuditEntryDto } from '../../core/models/api';

@Component({
  selector: 'app-admin-audit',
  imports: [DatePipe, Toasts, AdminNav],
  template: `
    <app-toasts />
    <app-admin-nav />
    <div class="page-head">
      <h2>Аудит</h2>
      <button class="btn secondary small" [disabled]="loading()" (click)="reload()">Обновить</button>
    </div>

    <table class="data">
      <thead>
        <tr>
          <th>Время (UTC)</th>
          <th>Пользователь</th>
          <th>Сущность</th>
          <th>Действие</th>
          <th>Изменения</th>
        </tr>
      </thead>
      <tbody>
        @for (a of items(); track a.id) {
          <tr>
            <td class="nowrap">{{ a.createdAtUtc | date: 'dd.MM.yyyy HH:mm:ss' : 'UTC' }}</td>
            <td>{{ shortId(a.userId) }}</td>
            <td>{{ a.entityType }}</td>
            <td>{{ a.action }}</td>
            <td class="changes"><code>{{ short(a.changes) }}</code></td>
          </tr>
        } @empty {
          <tr><td colspan="5" class="muted" style="text-align:center; padding:2rem">Записей нет</td></tr>
        }
      </tbody>
    </table>

    <div class="row" style="margin-top: 0.75rem">
      <button class="btn secondary small" [disabled]="page <= 1" (click)="go(page - 1)">← Назад</button>
      <span class="muted">Стр. {{ page }}</span>
      <button class="btn secondary small" [disabled]="items().length < 50" (click)="go(page + 1)">Вперёд →</button>
    </div>
  `,
  styles: [
    `
      .page-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
      .changes { max-width: 24rem; overflow-wrap: anywhere; font-size: 0.78rem; }
      .changes code { white-space: pre-wrap; }
      .nowrap { white-space: nowrap; }
    `,
  ],
})
export class AdminAudit {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);

  readonly items = signal<AuditEntryDto[]>([]);
  readonly loading = signal(false);
  page = 1;

  constructor() {
    this.reload();
  }

  go(p: number): void {
    this.page = Math.max(1, p);
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.api.audit(this.page, 50).subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.toast.error(extractError(err));
      },
    });
  }

  shortId(id: string | null | undefined): string {
    return id ? id.slice(0, 8) : '—';
  }

  short(json: string): string {
    try {
      const obj = JSON.parse(json) as Record<string, unknown>;
      return JSON.stringify(obj, null, 1);
    } catch {
      return json;
    }
  }
}
