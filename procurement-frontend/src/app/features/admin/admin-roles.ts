import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { AdminService } from '../admin.service';
import { extractError } from '../../shared/error';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { RoleDto } from '../../core/models/api';
import { AllPermissions } from '../../core/permissions';

@Component({
  selector: 'app-admin-roles',
  imports: [ToastModule, FormsModule, TableModule, ButtonModule, CheckboxModule],
  template: `
    <h2>Роли</h2>
    <p-toast />
    <p-table [value]="items()" [loading]="loading()">
      <ng-template #header>
        <tr>
          <th>Роль</th>
          <th>Разрешения</th>
          <th></th>
        </tr>
      </ng-template>
      <ng-template #body let-r>
        <tr>
          <td>{{ r.name }}</td>
          <td class="perms">
            @for (p of AllPermissions; track p.key) {
              <label class="perm">
                <p-checkbox [(ngModel)]="draft()[r.name][p.key]" [binary]="true" [ngModelOptions]="{ standalone: true }" />
                {{ p.label }}
              </label>
            }
          </td>
          <td>
            <p-button label="Сохранить" size="small" [loading]="busy()" (onClick)="save(r)" />
          </td>
        </tr>
      </ng-template>
    </p-table>
  `,
  styles: [
    `
      .perms { display: flex; flex-direction: column; gap: 0.3rem; }
      .perm { display: flex; gap: 0.4rem; align-items: center; }
      h2 { margin-top: 0; }
    `,
  ],
})
export class AdminRoles {
  private readonly api = inject(AdminService);
  private readonly toast = inject(MessageService);

  readonly AllPermissions = AllPermissions;
  readonly items = signal<RoleDto[]>([]);
  readonly draft = signal<Record<string, Record<string, boolean>>>({});
  readonly loading = signal(false);
  readonly busy = signal(false);

  constructor() {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.api.roles().subscribe({
      next: (roles) => {
        const draft: Record<string, Record<string, boolean>> = {};
        for (const r of roles) {
          draft[r.name] = {};
          for (const p of AllPermissions) draft[r.name][p.key] = r.permissions.includes(p.key);
        }
        this.items.set(roles);
        this.draft.set(draft);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  save(role: RoleDto): void {
    const draft = this.draft()[role.name];
    const selected = AllPermissions.filter((p) => draft[p.key]).map((p) => p.key);
    this.busy.set(true);
    this.api.setRolePermissions(role.name, selected).subscribe({
      next: () => { this.busy.set(false); this.toast.add({ severity: 'success', summary: 'Готово', detail: 'Разрешения сохранены', life: 3000 }); this.reload(); },
      error: (err: unknown) => { this.busy.set(false); this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 }); },
    });
  }
}
