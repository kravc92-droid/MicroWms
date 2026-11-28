import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService, Toasts } from '../../shared/toast';
import { extractError } from '../../shared/error';

@Component({
  selector: 'app-login',
  imports: [FormsModule, Toasts],
  template: `
    <app-toasts />
    <div class="login-wrap">
      <div class="login-card">
        <div class="login-logo">ЗК</div>
        <h1>Заявки на закупку</h1>
        <p class="muted">Вход в систему</p>
        <label class="field">
          Логин
          <input type="text" [(ngModel)]="userName" autocomplete="username" />
        </label>
        <label class="field">
          Пароль
          <input
            type="password"
            [(ngModel)]="password"
            autocomplete="current-password"
            (keyup.enter)="submit()"
          />
        </label>
        @if (error()) {
          <p class="login-error">{{ error() }}</p>
        }
        <button class="btn login-btn" [disabled]="busy()" (click)="submit()">
          {{ busy() ? 'Вход…' : 'Войти' }}
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .login-wrap {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
      }
      .login-card {
        width: 22rem;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        box-shadow: 0 8px 30px rgba(16, 24, 40, 0.1);
        padding: 2rem;
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
        text-align: center;
      }
      .login-logo {
        width: 3rem;
        height: 3rem;
        margin: 0 auto;
        border-radius: 10px;
        background: var(--primary);
        color: #fff;
        font-weight: 700;
        font-size: 1.2rem;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .login-error {
        color: var(--danger);
        margin: 0;
      }
      .login-btn {
        justify-content: center;
        padding: 0.6rem;
      }
      h1 { font-size: 1.2rem; margin: 0; }
    `,
  ],
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly userName = signal('');
  readonly password = signal('');
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  submit(): void {
    if (!this.userName() || !this.password() || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.login(this.userName(), this.password()).subscribe({
      next: () => this.router.navigate(['/requests/mine']),
      error: (err: unknown) => {
        this.busy.set(false);
        const msg =
          (err as { status?: number })?.status === 401
            ? 'Неверный логин или пароль'
            : extractError(err);
        this.error.set(msg);
        this.toast.error(msg, 'Ошибка входа');
      },
    });
  }
}
