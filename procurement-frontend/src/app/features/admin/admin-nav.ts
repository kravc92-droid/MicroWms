import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Permissions } from '../../core/permissions';

@Component({
  selector: 'app-admin-nav',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="admin-tabs">
      @if (auth.has(Permissions.AdminUsers)) {
        <a routerLink="/admin/users" routerLinkActive="active">Пользователи</a>
      }
      @if (auth.has(Permissions.AdminRoles)) {
        <a routerLink="/admin/roles" routerLinkActive="active">Роли</a>
      }
      @if (auth.has(Permissions.AdminDepartments)) {
        <a routerLink="/admin/departments" routerLinkActive="active">Подразделения</a>
      }
      @if (auth.has(Permissions.AdminAudit)) {
        <a routerLink="/admin/audit" routerLinkActive="active">Аудит</a>
      }
    </div>
  `,
  styles: [
    `
      .admin-tabs {
        display: flex;
        gap: 0.25rem;
        flex-wrap: wrap;
        border-bottom: 1px solid var(--border);
        margin-bottom: 1rem;
      }
      .admin-tabs a {
        padding: 0.45rem 0.9rem;
        border-radius: 8px 8px 0 0;
        color: var(--muted);
        font-weight: 500;
        border-bottom: 2px solid transparent;
        margin-bottom: -1px;
      }
      .admin-tabs a:hover { text-decoration: none; color: var(--text); background: var(--bg); }
      .admin-tabs a.active {
        color: var(--primary);
        border-bottom-color: var(--primary);
        background: transparent;
        font-weight: 600;
      }
    `,
  ],
})
export class AdminNav {
  protected readonly auth = inject(AuthService);
  protected readonly Permissions = Permissions;
}
