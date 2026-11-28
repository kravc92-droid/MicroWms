import { Component, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../admin.service';
import { AdminNav } from './admin-nav';
import { extractError } from '../../shared/error';
import { ToastService, Toasts } from '../../shared/toast';
import { DepartmentDto, RoleDto, UserDto } from '../../core/models/api';

@Component({
  selector: 'app-admin-users',
  imports: [Toasts, AdminNav, FormsModule],
  template: `
    <app-toasts />
    <app-admin-nav />
    <div class="page-head">
      <h2>Пользователи</h2>
      <button class="btn" (click)="openCreate()">+ Добавить</button>
    </div>

    <table class="data">
      <thead>
        <tr>
          <th>Логин</th>
          <th>Имя</th>
          <th>Email</th>
          <th>Подразделение</th>
          <th>Роли</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        @for (u of users(); track u.id) {
          <tr>
            <td>{{ u.userName }}</td>
            <td>{{ u.displayName }}</td>
            <td>{{ u.email }}</td>
            <td>{{ deptName(u.departmentId) }}</td>
            <td>{{ u.roles.join(', ') }}</td>
            <td><button class="btn link small" (click)="openEdit(u)">Изменить</button></td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="muted" style="text-align:center; padding:2rem">Пользователей нет</td></tr>
        }
      </tbody>
    </table>

    @if (dialog) {
      <div class="overlay" (click)="dialog = false">
        <div class="dialog" (click)="$event.stopPropagation()">
          <h3>{{ editingId ? 'Изменить пользователя' : 'Новый пользователь' }}</h3>
          <div class="dialog-body">
            @if (!editingId) {
              <label class="field">Логин *<input type="text" [(ngModel)]="userName" /></label>
              <label class="field">Пароль *<input type="password" [(ngModel)]="password" /></label>
            }
            <label class="field">Имя *<input type="text" [(ngModel)]="displayName" /></label>
            <label class="field">Email<input type="text" [(ngModel)]="email" /></label>
            <label class="field">
              Подразделение
              <select [(ngModel)]="departmentId">
                <option [ngValue]="null">Не выбрано</option>
                @for (d of depts(); track d.id) {
                  <option [value]="d.id">{{ d.name }}</option>
                }
              </select>
            </label>
            <div class="field-label">Роли</div>
            <div class="roles">
              @for (r of roleOptions(); track r) {
                <label class="check-row">
                  <input type="checkbox" [checked]="roles.includes(r)" (change)="toggleRole(r, $any($event.target).checked)" />
                  {{ r }}
                </label>
              }
            </div>
          </div>
          <div class="dialog-actions">
            <button class="btn secondary" (click)="dialog = false">Отмена</button>
            <button class="btn" [disabled]="busy()" (click)="save()">{{ busy() ? 'Сохранение…' : 'Сохранить' }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .page-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
      .field-label { font-size: 0.85rem; color: var(--muted); font-weight: 500; }
      .roles { display: flex; flex-wrap: wrap; gap: 0.75rem; }
      .check-row { display: inline-flex; gap: 0.35rem; align-items: center; }
    `,
  ],
})
export class AdminUsers {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);

  readonly users = signal<UserDto[]>([]);
  readonly depts = signal<DepartmentDto[]>([]);
  readonly roleOptions = signal<string[]>([]);
  readonly busy = signal(false);
  dialog = false;

  editingId: string | null = null;
  userName = '';
  password = '';
  displayName = '';
  email = '';
  departmentId: string | null = null;
  roles: string[] = [];

  private deptList: DepartmentDto[] = [];

  constructor() {
    this.reload();
  }

  reload(): void {
    this.api.users().subscribe({
      next: (u) => this.users.set(u),
      error: (err: unknown) => this.toast.error(extractError(err)),
    });
    this.api.departments().subscribe({
      next: (d) => {
        this.deptList = d;
        this.depts.set(d);
      },
    });
    this.api.roles().subscribe({
      next: (r: RoleDto[]) => this.roleOptions.set(r.map((x) => x.name)),
    });
  }

  deptName(id: string | null | undefined): string {
    return this.deptList.find((d) => d.id === id)?.name ?? '';
  }

  toggleRole(role: string, checked: boolean): void {
    this.roles = checked ? [...this.roles, role] : this.roles.filter((x) => x !== role);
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
      next: () => {
        this.busy.set(false);
        this.dialog = false;
        this.toast.success('Пользователь сохранён');
        this.reload();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.error(extractError(err));
      },
    });
  }
}
