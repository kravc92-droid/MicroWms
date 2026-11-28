import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { AdminService } from '../admin.service';
import { AuditEntryDto } from '../../core/models/api';

@Component({
  selector: 'app-admin-audit',
  imports: [DatePipe, TableModule, ButtonModule],
  template: `
    <h2>Аудит</h2>
    <p-table [value]="items()" [loading]="loading()" [paginator]="true" [rows]="50" [totalRecords]="total()">
      <ng-template #header>
        <tr>
          <th>Время (UTC)</th>
          <th>Пользователь</th>
          <th>Сущность</th>
          <th>Действие</th>
          <th>Изменения</th>
        </tr>
      </ng-template>
      <ng-template #body let-a>
        <tr>
          <td>{{ a.createdAtUtc | date: 'dd.MM.yyyy HH:mm:ss' : 'UTC' }}</td>
          <td>{{ a.userId }}</td>
          <td>{{ a.entityType }}</td>
          <td>{{ a.action }}</td>
          <td class="changes"><code>{{ short(a.changes) }}</code></td>
        </tr>
      </ng-template>
    </p-table>
    <p-button label="Обновить" [text]="true" (onClick)="reload()" />
  `,
  styles: [
    `
      .changes { max-width: 30rem; overflow-wrap: anywhere; font-size: 0.8rem; }
      h2 { margin-top: 0; }
    `,
  ],
})
export class AdminAudit {
  private readonly api = inject(AdminService);

  readonly items = signal<AuditEntryDto[]>([]);
  readonly loading = signal(false);
  readonly total = signal(0);
  private page = 1;

  constructor() {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.api.audit(this.page, 50).subscribe({
      next: (items) => { this.items.set(items); this.total.set(items.length < 50 ? this.page * 50 : (this.page + 1) * 50); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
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
