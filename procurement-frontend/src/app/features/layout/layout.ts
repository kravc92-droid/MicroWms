import { Component, inject } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../core/auth/auth.service';
import { Permissions } from '../../core/permissions';

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule],
  template: `
    <header class="topbar">
      <span class="brand">Заявки на закупку</span>
      <nav>
        <a routerLink="/requests/mine" routerLinkActive="active">Мои заявки</a>
        @if (auth.has(Permissions.RequestsViewAll)) {
          <a routerLink="/requests/queue" routerLinkActive="active">Общая очередь</a>
        }
        @if (auth.has(Permissions.RequestsCreate)) {
          <a routerLink="/requests/new" routerLinkActive="active">Новая заявка</a>
        }
        @if (auth.hasAny([Permissions.AdminUsers, Permissions.AdminRoles, Permissions.AdminDepartments, Permissions.AdminAudit])) {
          <span class="admin-group">
            @if (auth.has(Permissions.AdminUsers)) {
              <a routerLink="/admin/users" routerLinkActive="active">Пользователи</a>
            }
            @if (auth.has(Permissions.AdminDepartments)) {
              <a routerLink="/admin/departments" routerLinkActive="active">Подразделения</a>
            }
            @if (auth.has(Permissions.AdminRoles)) {
              <a routerLink="/admin/roles" routerLinkActive="active">Роли</a>
            }
            @if (auth.has(Permissions.AdminAudit)) {
              <a routerLink="/admin/audit" routerLinkActive="active">Аудит</a>
            }
          </span>
        }
      </nav>
      <span class="spacer"></span>
      <span class="user">{{ auth.userDisplayName() }}</span>
      <p-button label="Выйти" severity="secondary" [text]="true" (onClick)="logout()" />
    </header>
    <main class="content">
      <router-outlet />
    </main>
  `,
  styles: [
    `
      .topbar {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0.5rem 1rem;
        border-bottom: 1px solid var(--p-content-border-color);
      }
      .brand {
        font-weight: 700;
        white-space: nowrap;
      }
      nav {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      nav a {
        padding: 0.35rem 0.75rem;
        border-radius: 6px;
        text-decoration: none;
        color: var(--p-text-muted-color);
      }
      nav a.active,
      nav a:hover {
        background: var(--p-content-border-color);
        color: var(--p-text-color);
      }
      .admin-group {
        display: flex;
        gap: 0.5rem;
        padding-left: 0.75rem;
        border-left: 1px solid var(--p-content-border-color);
      }
      .spacer {
        flex: 1;
      }
      .user {
        color: var(--p-text-muted-color);
      }
      .content {
        padding: 1rem;
        max-width: 80rem;
        margin: 0 auto;
      }
    `,
  ],
})
export class Layout {
  protected readonly auth = inject(AuthService);
  protected readonly Permissions = Permissions;
  private readonly router = inject(Router);

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
