import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AdminService } from '../admin.service';
import { extractError } from '../../shared/error';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { DepartmentDto } from '../../core/models/api';

@Component({
  selector: 'app-admin-departments',
  imports: [ToastModule, FormsModule, TableModule, ButtonModule, InputTextModule],
  template: `
    <h2>Подразделения</h2>
    <p-toast />
    <div class="add">
      <input pInputText placeholder="Название" [(ngModel)]="newName" (keyup.enter)="create()" />
      <p-button label="Добавить" [loading]="busy()" (onClick)="create()" />
    </div>
    <p-table [value]="items()" [loading]="loading()">
      <ng-template #header>
        <tr><th>Название</th><th></th></tr>
      </ng-template>
      <ng-template #body let-d>
        <tr>
          <td>{{ d.name }}</td>
          <td>
            <p-button icon="pi pi-pencil" size="small" [text]="true" (onClick)="startRename(d)" />
          </td>
        </tr>
      </ng-template>
    </p-table>
    @if (renaming) {
      <div class="add">
        <input pInputText [(ngModel)]="renameValue" (keyup.enter)="confirmRename()" />
        <p-button label="Сохранить" size="small" (onClick)="confirmRename()" />
        <p-button label="Отмена" size="small" [text]="true" severity="secondary" (onClick)="renaming = null" />
      </div>
    }
  `,
  styles: [
    `
      .add { display: flex; gap: 0.5rem; margin: 0.75rem 0 1rem; max-width: 26rem; }
      .add input { flex: 1; }
      h2 { margin-top: 0; }
    `,
  ],
})
export class AdminDepartments {
  private readonly api = inject(AdminService);
  private readonly toast = inject(MessageService);

  readonly items = signal<DepartmentDto[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);

  newName = '';
  renaming: string | null = null;
  renameValue = '';

  constructor() {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.api.departments().subscribe({
      next: (d) => { this.items.set(d); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  create(): void {
    if (!this.newName.trim() || this.busy()) return;
    this.busy.set(true);
    this.api.createDepartment(this.newName.trim()).subscribe({
      next: () => { this.busy.set(false); this.newName = ''; this.toast.add({ severity: 'success', summary: 'Готово', detail: 'Подразделение добавлено', life: 3000 }); this.reload(); },
      error: (err: unknown) => { this.busy.set(false); this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 }); },
    });
  }

  startRename(d: DepartmentDto): void {
    this.renaming = d.id;
    this.renameValue = d.name;
  }

  confirmRename(): void {
    if (!this.renaming || !this.renameValue.trim()) return;
    this.api.renameDepartment(this.renaming, this.renameValue.trim()).subscribe({
      next: () => { this.renaming = null; this.toast.add({ severity: 'success', summary: 'Готово', detail: 'Сохранено', life: 3000 }); this.reload(); },
      error: (err: unknown) => this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 }),
    });
  }
}
