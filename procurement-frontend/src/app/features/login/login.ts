import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { AuthService } from '../../core/auth/auth.service';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { extractError } from '../../shared/error';

@Component({
  selector: 'app-login',
  imports: [FormsModule, ButtonModule, InputTextModule, CardModule, ToastModule],
  template: `
    <p-toast />
    <div class="login-wrap">
      <p-card header="Заявки на закупку" subheader="Вход в систему">
        <div class="p-field">
          <label for="userName">Логин</label>
          <input pInputText id="userName" [(ngModel)]="userName" autocomplete="username" />
        </div>
        <div class="p-field">
          <label for="password">Пароль</label>
          <input
            pInputText
            id="password"
            type="password"
            [(ngModel)]="password"
            autocomplete="current-password"
            (keyup.enter)="submit()"
          />
        </div>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        <p-button label="Войти" [loading]="busy()" (onClick)="submit()" />
      </p-card>
    </div>
  `,
  styles: [
    `
      .login-wrap {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 100vh;
      }
      p-card {
        width: 22rem;
      }
      .p-field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        margin-bottom: 1rem;
      }
      .error {
        color: var(--p-red-500);
      }
    `,
  ],
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(MessageService);
  private readonly router = inject(Router);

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
        const msg = (err as { status?: number })?.status === 401 ? 'Неверный логин или пароль' : extractError(err);
        this.error.set(msg);
        this.toast.add({ severity: 'error', summary: 'Ошибка входа', detail: msg, life: 6000 });
      },
    });
  }
}
