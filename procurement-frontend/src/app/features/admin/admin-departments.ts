import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../admin.service';
import { AdminNav } from './admin-nav';
import { extractError } from '../../shared/error';
import { ToastService, Toasts } from '../../shared/toast';
import { DepartmentDto } from '../../core/models/api';

@Component({
  selector: 'app-admin-departments',
  imports: [Toasts, AdminNav, FormsModule],
  template: `
    <app-toasts />
    <app-admin-nav />
    <h2>Подразделения</h2>
    <div class="add">
      <input type="text" placeholder="Название" [(ngModel)]="newName" (keyup.enter)="create()" />
      <button class="btn" [disabled]="busy()" (click)="create()">Добавить</button>
    </div>

    <table class="data">
      <thead>
        <tr><th>Название</th><th style="width:6rem"></th></tr>
      </thead>
      <tbody>
        @for (d of items(); track d.id) {
          <tr>
            <td>
              @if (renaming === d.id) {
                <div class="rename">
                  <input type="text" [(ngModel)]="renameValue" (keyup.enter)="confirmRename()" />
                  <button class="btn small" (click)="confirmRename()">Сохранить</button>
                  <button class="btn secondary small" (click)="renaming = null">Отмена</button>
                </div>
              } @else {
                {{ d.name }}
              }
            </td>
            <td>
              @if (renaming !== d.id) {
                <button class="btn link small" (click)="startRename(d)">Переименовать</button>
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="2" class="muted" style="text-align:center; padding:2rem">Подразделений нет</td></tr>
        }
      </tbody>
    </table>
  `,
  styles: [
    `
      h2 { margin-bottom: 0.75rem; }
      .add { display: flex; gap: 0.5rem; margin-bottom: 1rem; max-width: 26rem; }
      .rename { display: flex; gap: 0.5rem; }
      .rename input { max-width: 16rem; }
    `,
  ],
})
export class AdminDepartments {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);

  readonly items = signal<DepartmentDto[]>([]);
  readonly busy = signal(false);

  newName = '';
  renaming: string | null = null;
  renameValue = '';

  constructor() {
    this.reload();
  }

  reload(): void {
    this.api.departments().subscribe({
      next: (d) => this.items.set(d),
      error: (err: unknown) => this.toast.error(extractError(err)),
    });
  }

  create(): void {
    if (!this.newName.trim() || this.busy()) return;
    this.busy.set(true);
    this.api.createDepartment(this.newName.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.newName = '';
        this.toast.success('Подразделение добавлено');
        this.reload();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.error(extractError(err));
      },
    });
  }

  startRename(d: DepartmentDto): void {
    this.renaming = d.id;
    this.renameValue = d.name;
  }

  confirmRename(): void {
    if (!this.renaming || !this.renameValue.trim()) return;
    this.api.renameDepartment(this.renaming, this.renameValue.trim()).subscribe({
      next: () => {
        this.renaming = null;
        this.toast.success('Сохранено');
        this.reload();
      },
      error: (err: unknown) => this.toast.error(extractError(err)),
    });
  }
}
