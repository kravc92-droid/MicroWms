import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { AdminService } from '../admin.service';
import { extractError } from '../../shared/error';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { DepartmentDto, RoleDto, UserDto } from '../../core/models/api';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-admin-users',
  imports: [ToastModule, FormsModule, TableModule, ButtonModule, DialogModule, InputTextModule, SelectModule, MultiSelectModule],
  template: `
    <h2>Пользователи</h2>
    <p-toast />
    <p-button label="Добавить" icon="pi pi-plus" (onClick)="openCreate()" />
    <p-table [value]="users()" [loading]="loading()">
      <ng-template #header>
        <tr>
          <th>Логин</th>
          <th>Имя</th>
          <th>Email</th>
          <th>Подразделение</th>
          <th>Роли</th>
          <th></th>
        </tr>
      </ng-template>
      <ng-template #body let-u>
        <tr>
          <td>{{ u.userName }}</td>
          <td>{{ u.displayName }}</td>
          <td>{{ u.email }}</td>
          <td>{{ deptName(u.departmentId) }}</td>
          <td>{{ u.roles.join(', ') }}</td>
          <td><p-button label="Изменить" size="small" [text]="true" (onClick)="openEdit(u)" /></td>
        </tr>
      </ng-template>
    </p-table>

    <p-dialog [header]="editingId ? 'Изменить пользователя' : 'Новый пользователь'" [(visible)]="dialog" [modal]="true" [style]="{ width: '28rem' }">
      <div class="form">
        @if (!editingId) {
          <label>Логин *</label>
          <input pInputText [(ngModel)]="userName" />
          <label>Пароль *</label>
          <input pInputText type="password" [(ngModel)]="password" />
        }
        <label>Имя *</label>
        <input pInputText [(ngModel)]="displayName" />
        <label>Email</label>
        <input pInputText [(ngModel)]="email" />
        <label>Подразделение</label>
        <p-select [options]="deptOptions()" placeholder="Не выбрано" [showClear]="true" optionLabel="label" optionValue="value" [(ngModel)]="departmentId" />
        <label>Роли</label>
        <p-multiselect [options]="roleOptions()" optionLabel="label" optionValue="value" [(ngModel)]="roles" [filter]="false" />
      </div>
      <ng-template #footer>
        <p-button label="Отмена" [text]="true" severity="secondary" (onClick)="dialog = false" />
        <p-button label="Сохранить" [loading]="busy()" (onClick)="save()" />
      </ng-template>
    </p-dialog>
  `,
  styles: [
    `
      .form { display: flex; flex-direction: column; gap: 0.4rem; }
      h2 { margin-top: 0; }
    `,
  ],
})
export class AdminUsers {
  private readonly api = inject(AdminService);
  private readonly toast = inject(MessageService);

  readonly users = signal<UserDto[]>([]);
  readonly deptOptions = signal<{ label: string; value: string }[]>([]);
  readonly roleOptions = signal<{ label: string; value: string }[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);
  dialog = false;

  editingId: string | null = null;
  userName = '';
  password = '';
  displayName = '';
  email = '';
  departmentId: string | null = null;
  roles: string[] = [];

  private depts: DepartmentDto[] = [];

  constructor() {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.api.users().subscribe({
      next: (u) => { this.users.set(u); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
    this.api.departments().subscribe({ next: (d) => {
      this.depts = d;
      this.deptOptions.set(d.map((x) => ({ label: x.name, value: x.id })));
    }});
    this.api.roles().subscribe({ next: (r: RoleDto[]) => {
      this.roleOptions.set(r.map((x) => ({ label: x.name, value: x.name })));
    }});
  }

  deptName(id: string | null | undefined): string {
    return this.depts.find((d) => d.id === id)?.name ?? '';
  }

  openCreate(): void {
    this.editingId = null;
    this.userName = '';
    this.password = '';
    this.displayName = '';
    this.email = '';
    this.departmentId = null;
    this.roles = [];
    this.dialog = true;
  }

  openEdit(u: UserDto): void {
    this.editingId = u.id;
    this.userName = u.userName;
    this.displayName = u.displayName;
    this.email = u.email ?? '';
    this.departmentId = u.departmentId ?? null;
    this.roles = [...u.roles];
    this.dialog = true;
  }

  save(): void {
    if (this.busy()) return;
    this.busy.set(true);
    const call$: Observable<unknown> = this.editingId
      ? this.api.updateUser({
          userId: this.editingId,
          departmentId: this.departmentId,
          roles: this.roles,
          newPassword: this.password || null,
        })
      : this.api.createUser({
          userName: this.userName.trim(),
          password: this.password,
          displayName: this.displayName.trim(),
          email: this.email.trim() || null,
          departmentId: this.departmentId,
          roles: this.roles,
        });
    call$.subscribe({
      next: () => { this.busy.set(false); this.dialog = false; this.reload(); },
      error: (err: unknown) => { this.busy.set(false); this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 }); },
    });
  }
}
