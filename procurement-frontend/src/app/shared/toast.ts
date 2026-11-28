import { Injectable, Component, signal } from '@angular/core';

export interface ToastItem {
  id: number;
  severity: 'success' | 'error' | 'info';
  summary: string;
  detail: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly items = signal<ToastItem[]>([]);
  private seq = 0;

  success(detail: string, summary = 'Готово'): void {
    this.push('success', summary, detail);
  }

  error(detail: string, summary = 'Ошибка'): void {
    this.push('error', summary, detail, 7000);
  }

  info(detail: string, summary = ''): void {
    this.push('info', summary, detail);
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((t) => t.id !== id));
  }

  private push(severity: ToastItem['severity'], summary: string, detail: string, ttl = 3500): void {
    const item: ToastItem = { id: ++this.seq, severity, summary, detail };
    this.items.update((list) => [...list, item]);
    setTimeout(() => this.dismiss(item.id), ttl);
  }
}

@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts">
      @for (t of toast.items(); track t.id) {
        <div class="toast" [class]="'toast ' + t.severity" (click)="toast.dismiss(t.id)">
          @if (t.summary) {<div class="toast-summary">{{ t.summary }}</div>}
          <div class="toast-detail">{{ t.detail }}</div>
        </div>
      }
    </div>
  `,
})
export class Toasts {
  constructor(public toast: ToastService) {}
}
