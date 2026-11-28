import { Component, inject } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/toast';
import { Permissions } from '../../core/permissions';

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="topbar-inner">
        <a routerLink="/requests/mine" class="brand">
          <span class="brand-mark">ЗК</span>
          <span>Заявки на закупку</span>
        </a>
        <nav>
          <a routerLink="/requests/mine" routerLinkActive="active">Мои заявки</a>
          @if (auth.has(Permissions.RequestsViewAll)) {
            <a routerLink="/requests/queue" routerLinkActive="active">Очередь</a>
          }
          @if (auth.has(Permissions.PurchasingMarkDelivered)) {
            <a routerLink="/deliveries" routerLinkActive="active">Поставки</a>
          }
          @if (auth.hasAny([Permissions.AdminUsers, Permissions.AdminRoles, Permissions.AdminDepartments, Permissions.AdminAudit])) {
            <a routerLink="/admin/users" routerLinkActive="active">Админ</a>
          }
        </nav>
        <span class="spacer"></span>
        <span class="user-chip">
          <span class="avatar">{{ initials }}</span>
          <span class="user-name">{{ auth.userDisplayName() }}</span>
        </span>
        <button class="btn ghost logout-btn" (click)="logout()">Выйти</button>
      </div>
    </header>
    <main class="content">
      <router-outlet />
    </main>
  `,
  styles: [
    `
      .topbar {
        background: var(--surface);
        border-bottom: 1px solid var(--border);
        position: sticky;
        top: 0;
        z-index: 50;
      }
      .topbar-inner {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.75rem 1rem;
        padding: 0.5rem 1.25rem;
        max-width: 80rem;
        margin: 0 auto;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-weight: 700;
        color: var(--text);
      }
      .brand:hover { text-decoration: none; }
      .brand-mark {
        background: var(--primary);
        color: #fff;
        border-radius: 8px;
        width: 1.8rem;
        height: 1.8rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.8rem;
      }
      nav { display: flex; gap: 0.25rem; }
      nav a {
        padding: 0.4rem 0.8rem;
        border-radius: 8px;
        color: var(--muted);
        font-weight: 500;
      }
      nav a:hover { text-decoration: none; background: var(--bg); color: var(--text); }
      nav a.active { background: var(--primary-soft); color: var(--primary); }
      .user-chip { display: flex; align-items: center; gap: 0.45rem; }
      .avatar {
        width: 1.8rem;
        height: 1.8rem;
        border-radius: 50%;
        background: var(--primary-soft);
        color: var(--primary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.75rem;
        font-weight: 700;
      }
      .user-name { font-weight: 500; }
      .content {
        max-width: 80rem;
        margin: 0 auto;
        padding: 1.25rem;
      }
      @media (max-width: 640px) {
        .topbar-inner { padding: 0.5rem 0.85rem; }
        nav {
          order: 3;
          flex-basis: 100%;
          overflow-x: auto;
          padding-bottom: 0.25rem;
        }
        .user-chip { order: 1; margin-left: auto; }
        .logout-btn { order: 1; }
      }
    `,
  ],
})
export class Layout {
  protected readonly auth = inject(AuthService);
  protected readonly Permissions = Permissions;
  private readonly router = inject(Router);

  get initials(): string {
    const parts = (this.auth.userDisplayName() || '').trim().split(/\s+/);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
