import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../admin.service';
import { AdminNav } from './admin-nav';
import { extractError } from '../../shared/error';
import { ToastService, Toasts } from '../../shared/toast';
import { RoleDto } from '../../core/models/api';
import { AllPermissions } from '../../core/permissions';

@Component({
  selector: 'app-admin-roles',
  imports: [Toasts, AdminNav, FormsModule],
  template: `
    <app-toasts />
    <app-admin-nav />
    <h2>Роли и права</h2>
    <p class="muted">Права настраиваются без изменения кода — отметьте, что разрешено каждой роли</p>

    @for (r of items(); track r.name) {
      <div class="card">
        <div class="role-head">
          <h3>{{ r.name }}</h3>
          <button class="btn small" [disabled]="busy()" (click)="save(r)">Сохранить</button>
        </div>
        <div class="perms">
          @for (p of AllPermissions; track p.key) {
            <label class="check-row">
              <input
                type="checkbox"
                [checked]="draft()[r.name]?.[p.key] ?? false"
                (change)="toggle(r.name, p.key, $any($event.target).checked)"
              />
              {{ p.label }}
            </label>
          }
        </div>
      </div>
    }
  `,
  styles: [
    `
      h2 { margin-bottom: 0.25rem; }
      .role-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
      .role-head h3 { margin: 0; color: var(--text); }
      .perms { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 0.4rem 1rem; }
      .check-row { display: inline-flex; gap: 0.4rem; align-items: center; }
    `,
  ],
})
export class AdminRoles {
  protected readonly AllPermissions = AllPermissions;
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);

  readonly items = signal<RoleDto[]>([]);
  readonly draft = signal<Record<string, Record<string, boolean>>>({});
  readonly busy = signal(false);

  constructor() {
    this.reload();
  }

  reload(): void {
    this.api.roles().subscribe({
      next: (roles) => {
        const draft: Record<string, Record<string, boolean>> = {};
        for (const r of roles) {
          draft[r.name] = {};
          for (const p of AllPermissions) draft[r.name][p.key] = r.permissions.includes(p.key);
        }
        this.items.set(roles);
        this.draft.set(draft);
      },
      error: (err: unknown) => this.toast.error(extractError(err)),
    });
  }

  toggle(role: string, permission: string, checked: boolean): void {
    this.draft.update((all) => ({
      ...all,
      [role]: { ...all[role], [permission]: checked },
    }));
  }

  save(role: RoleDto): void {
    const draft = this.draft()[role.name];
    const selected = AllPermissions.filter((p) => draft[p.key]).map((p) => p.key);
    this.busy.set(true);
    this.api.setRolePermissions(role.name, selected).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Разрешения сохранены');
        this.reload();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.error(extractError(err));
      },
    });
  }
}
