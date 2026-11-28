import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { CardModule } from 'primeng/card';
import { RequestsService } from '../requests.service';
import { extractError } from '../../shared/error';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { AuthService } from '../../core/auth/auth.service';
import { Permissions } from '../../core/permissions';
import {
  HistoryEventDto,
  ItemStatus,
  RequestDetail as RequestDetailModel,
  RequestStatus,
} from '../../core/models/api';
import {
  requestStatusLabels,
  requestStatusSeverity,
  itemStatusLabels,
  itemStatusSeverity,
  priorityLabels,
  prioritySeverity,
  eventTypeLabels,
  eventTypeSeverity,
} from '../../shared/labels';

function toIsoDate(d: Date | null): string | null {
  if (!d) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

@Component({
  selector: 'app-request-detail',
  imports: [
    FormsModule,
    ToastModule,
    DatePipe,
    RouterLink,
    TableModule,
    TagModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    DatePickerModule,
    CardModule,
  ],
  template: `
    <p-toast />
    @if (request(); as r) {
      <div class="header">
        <h2>
          <a routerLink="/requests/mine">←</a>
          {{ r.number }} — {{ r.title }}
        </h2>
        <div class="badges">
          <p-tag [value]="statusLabel(r.status)" [severity]="statusSeverity(r.status)" />
          <p-tag [value]="priorityLabel(r.priority)" [severity]="prioritySeverity(r.priority)" />
        </div>
      </div>

      @if (r.cancellationReason) {
        <p class="cancel-reason">Причина отмены: {{ r.cancellationReason }}</p>
      }

      <div class="actions">
        @if (canEdit(r)) {
          <p-button label="Редактировать" [routerLink]="['/requests', r.id, 'edit']" />
        }
        @if (canSubmit(r)) {
          <p-button label="Отправить" severity="success" [loading]="busy()" (onClick)="submit()" />
        }
        @if (canApprove(r)) {
          <p-button label="Согласовать" severity="success" [loading]="busy()" (onClick)="approve()" />
          <p-button label="Отклонить" severity="warn" [loading]="busy()" (onClick)="rejectDialog = true" />
        }
        @if (canTake(r)) {
          <p-button label="Взять в работу" severity="info" [loading]="busy()" (onClick)="takeInWork()" />
        }
        @if (canCancel(r)) {
          <p-button label="Отменить заявку" severity="danger" (onClick)="cancelRequestDialog = true" />
        }
      </div>

      <p-card header="Позиции">
        <p-table [value]="r.items" dataKey="id">
          <ng-template #header>
            <tr>
              <th>Наименование</th>
              <th>Код</th>
              <th>Кол-во</th>
              <th>Ед.</th>
              <th>Статус</th>
              <th>Поставщик</th>
              <th>Поставка к</th>
              <th>Действия</th>
            </tr>
          </ng-template>
          <ng-template #body let-item>
            <tr>
              <td>{{ item.name }}</td>
              <td>{{ item.code }}</td>
              <td>{{ item.quantity }}</td>
              <td>{{ item.unit }}</td>
              <td><p-tag [value]="itemStatusLabel(item.status)" [severity]="itemStatusSeverity(item.status)" /></td>
              <td>{{ item.supplier }}@if (item.supplierOrderNo) {<span> ({{ item.supplierOrderNo }})</span>}</td>
              <td>{{ item.expectedDeliveryDate | date: 'dd.MM.yyyy' }}</td>
              <td class="item-actions">
                @if (auth.has(Permissions.PurchasingMarkOrdered) && item.status === 'New' && r.status !== 'Draft') {
                  <p-button label="Заказать" size="small" (onClick)="openOrderDialog(item.id)" />
                }
                @if (auth.has(Permissions.PurchasingMarkDelivered) && item.status === 'Ordered') {
                  <p-button label="Поставлено" size="small" severity="success" [loading]="busy()" (onClick)="deliver(item.id)" />
                }
                @if (auth.has(Permissions.PurchasingCancelItem) && (item.status === 'New' || item.status === 'Ordered') && r.status !== 'Draft') {
                  <p-button label="Отменить" size="small" severity="danger" [text]="true" (onClick)="openCancelItemDialog(item.id)" />
                }
              </td>
            </tr>
          </ng-template>
        </p-table>
      </p-card>

      <p-card header="Комментарии">
        @for (c of r.comments; track c.id) {
          <div class="comment">
            <span class="meta">{{ c.createdAtUtc | date: 'dd.MM.yyyy HH:mm' : 'UTC' }} @if (c.editedAtUtc) {<i>изменён</i>}</span>
            @if (editingCommentId() === c.id) {
              <input pInputText [(ngModel)]="editingCommentText" (keyup.enter)="saveComment(c.id)" />
              <p-button label="OK" size="small" (onClick)="saveComment(c.id)" />
              <p-button label="Отмена" size="small" [text]="true" severity="secondary" (onClick)="editingCommentId.set(null)" />
            } @else {
              <span>{{ c.text }}</span>
              @if (meId() === c.authorId) {
                <p-button icon="pi pi-pencil" size="small" [text]="true" severity="secondary" (onClick)="startEditComment(c.id, c.text)" />
              }
            }
          </div>
        } @empty {
          <p>Комментариев пока нет.</p>
        }
        @if (auth.has(Permissions.CommentsAdd)) {
          <div class="add-comment">
            <textarea pTextarea [(ngModel)]="newComment" placeholder="Новый комментарий" rows="2"></textarea>
            <p-button label="Отправить" size="small" [loading]="busy()" (onClick)="addComment()" />
          </div>
        }
      </p-card>

      <p-card header="История">
        <ul class="history">
          @for (e of r.events; track e.id) {
            <li>
              <p-tag [value]="eventLabel(e)" [severity]="eventSeverity(e)" />
              <span class="meta">{{ e.createdAtUtc | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}</span>
              @if (payloadText(e)) {
                <span class="payload">{{ payloadText(e) }}</span>
              }
            </li>
          } @empty {
            <li>Событий нет.</li>
          }
        </ul>
      </p-card>
    } @else {
      <p>Загрузка…</p>
    }

    <p-dialog header="Заказ позиции" [(visible)]="orderDialog" [modal]="true" [style]="{ width: '26rem' }">
      <div class="dialog-form">
        <label>Поставщик *</label>
        <input pInputText [(ngModel)]="orderSupplier" />
        <label>Номер заказа у поставщика</label>
        <input pInputText [(ngModel)]="orderNo" />
        <label>Ожидаемая поставка</label>
        <p-datepicker [(ngModel)]="orderDate" [dateFormat]="'dd.mm.yy'" [showIcon]="true" />
      </div>
      <ng-template #footer>
        <p-button label="Отмена" [text]="true" severity="secondary" (onClick)="orderDialog = false" />
        <p-button label="Заказать" [loading]="busy()" (onClick)="confirmOrder()" />
      </ng-template>
    </p-dialog>

    <p-dialog header="Отмена заявки" [(visible)]="cancelRequestDialog" [modal]="true" [style]="{ width: '26rem' }">
      <div class="dialog-form">
        <label>Причина *</label>
        <textarea pTextarea rows="3" [(ngModel)]="cancelReason"></textarea>
      </div>
      <ng-template #footer>
        <p-button label="Отмена" [text]="true" severity="secondary" (onClick)="cancelRequestDialog = false" />
        <p-button label="Отменить заявку" severity="danger" [loading]="busy()" (onClick)="confirmCancelRequest()" />
      </ng-template>
    </p-dialog>

    <p-dialog header="Отклонение заявки" [(visible)]="rejectDialog" [modal]="true" [style]="{ width: '26rem' }">
      <div class="dialog-form">
        <label>Причина *</label>
        <textarea pTextarea rows="3" [(ngModel)]="rejectReason"></textarea>
      </div>
      <ng-template #footer>
        <p-button label="Отмена" [text]="true" severity="secondary" (onClick)="rejectDialog = false" />
        <p-button label="Отклонить" severity="warn" [loading]="busy()" (onClick)="confirmReject()" />
      </ng-template>
    </p-dialog>

    <p-dialog header="Отмена позиции" [(visible)]="cancelItemDialog" [modal]="true" [style]="{ width: '26rem' }">
      <div class="dialog-form">
        <label>Причина *</label>
        <textarea pTextarea rows="3" [(ngModel)]="cancelItemReason"></textarea>
      </div>
      <ng-template #footer>
        <p-button label="Назад" [text]="true" severity="secondary" (onClick)="cancelItemDialog = false" />
        <p-button label="Отменить позицию" severity="danger" [loading]="busy()" (onClick)="confirmCancelItem()" />
      </ng-template>
    </p-dialog>
  `,
  styles: [
    `
      .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .badges {
        display: flex;
        gap: 0.5rem;
      }
      .actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        margin: 0.75rem 0 1rem;
      }
      .item-actions {
        display: flex;
        gap: 0.25rem;
        flex-wrap: wrap;
      }
      .cancel-reason {
        color: var(--p-red-500);
      }
      .comment {
        display: flex;
        gap: 0.5rem;
        align-items: baseline;
        margin-bottom: 0.5rem;
        flex-wrap: wrap;
      }
      .meta {
        color: var(--p-text-muted-color);
        font-size: 0.85rem;
      }
      .add-comment {
        display: flex;
        gap: 0.5rem;
        margin-top: 0.75rem;
        align-items: flex-start;
      }
      .add-comment textarea {
        flex: 1;
      }
      .history {
        list-style: none;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .history li {
        display: flex;
        gap: 0.5rem;
        align-items: baseline;
        flex-wrap: wrap;
      }
      .payload {
        color: var(--p-text-muted-color);
        font-size: 0.85rem;
      }
      .dialog-form {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
    `,
  ],
})
export class RequestDetail {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(MessageService);
  protected readonly Permissions = Permissions;
  private readonly api = inject(RequestsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly request = signal<RequestDetailModel | null>(null);
  readonly busy = signal(false);
  readonly editingCommentId = signal<string | null>(null);
  editingCommentText = '';
  newComment = '';

  orderDialog = false;
  orderItemId: string | null = null;
  orderSupplier = '';
  orderNo = '';
  orderDate: Date | null = null;

  cancelRequestDialog = false;
  cancelReason = '';

  rejectDialog = false;
  rejectReason = '';

  cancelItemDialog = false;
  cancelItemId: string | null = null;
  cancelItemReason = '';

  readonly meId = signal<string | null>(null);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.load(id);
    this.auth.whoAmI().subscribe({
      next: (me) => this.meId.set(me?.id ?? null),
      error: () => this.meId.set(null),
    });
  }

  load(id: string): void {
    this.api.byId(id).subscribe({
      next: (r) => this.request.set(r),
      error: () => void this.router.navigate(['/requests/mine']),
    });
  }

  canEdit(r: RequestDetailModel): boolean {
    if (r.status !== 'Draft') return false;
    return (
      this.auth.has(Permissions.RequestsEditAll) ||
      (this.auth.has(Permissions.RequestsEditOwn) && r.createdById === this.meId())
    );
  }

  canSubmit(r: RequestDetailModel): boolean {
    if (r.status !== 'Draft') return false;
    return (
      this.auth.has(Permissions.RequestsEditAll) ||
      (this.auth.has(Permissions.RequestsEditOwn) && r.createdById === this.meId())
    );
  }

  canApprove(r: RequestDetailModel): boolean {
    return r.status === 'OnApproval' && this.auth.has(Permissions.ApprovalsDecide);
  }

  canTake(r: RequestDetailModel): boolean {
    const s = r.status;
    const allowed =
      s === 'Approved' ||
      s === 'PartiallyOrdered' ||
      s === 'Ordered' ||
      s === 'PartiallyDelivered';
    return allowed && this.auth.has(Permissions.PurchasingTake);
  }

  canCancel(r: RequestDetailModel): boolean {
    const s = r.status;
    if (s === 'Draft' || s === 'Cancelled' || s === 'Delivered') return false;
    return (
      this.auth.has(Permissions.RequestsCancelAll) ||
      (this.auth.has(Permissions.RequestsCancelOwn) && r.createdById === this.meId())
    );
  }

  submit(): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.submit(id));
  }

  approve(): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.approve(id));
  }

  takeInWork(): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.takeInWork(id));
  }

  confirmReject(): void {
    const id = this.request()?.id;
    if (!id || !this.rejectReason.trim()) return;
    this.run(this.api.reject(id, this.rejectReason.trim()), () => (this.rejectDialog = false));
  }

  confirmCancelRequest(): void {
    const id = this.request()?.id;
    if (!id || !this.cancelReason.trim()) return;
    this.run(this.api.cancel(id, this.cancelReason.trim()), () => (this.cancelRequestDialog = false));
  }

  openOrderDialog(itemId: string): void {
    this.orderItemId = itemId;
    this.orderSupplier = '';
    this.orderNo = '';
    this.orderDate = null;
    this.orderDialog = true;
  }

  confirmOrder(): void {
    const id = this.request()?.id;
    if (!id || !this.orderItemId || !this.orderSupplier.trim()) return;
    this.busy.set(true);
    this.api
      .markOrdered(id, this.orderItemId, {
        supplier: this.orderSupplier.trim(),
        supplierOrderNo: this.orderNo.trim() || null,
        expectedDeliveryDate: toIsoDate(this.orderDate),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.orderDialog = false;
          this.load(id);
        },
        error: (err: unknown) => {
          this.busy.set(false);
          this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 });
        },
      });
  }

  deliver(itemId: string): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.markDelivered(id, itemId));
  }

  openCancelItemDialog(itemId: string): void {
    this.cancelItemId = itemId;
    this.cancelItemReason = '';
    this.cancelItemDialog = true;
  }

  confirmCancelItem(): void {
    const id = this.request()?.id;
    if (!id || !this.cancelItemId || !this.cancelItemReason.trim()) return;
    this.run(this.api.cancelItem(id, this.cancelItemId, this.cancelItemReason.trim()), () => {
      this.cancelItemDialog = false;
    });
  }

  addComment(): void {
    const id = this.request()?.id;
    if (!id || !this.newComment.trim()) return;
    this.busy.set(true);
    this.api.addComment(id, this.newComment.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.newComment = '';
        this.load(id);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 });
      },
    });
  }

  startEditComment(commentId: string, text: string): void {
    this.editingCommentId.set(commentId);
    this.editingCommentText = text;
  }

  saveComment(commentId: string): void {
    const id = this.request()?.id;
    if (!id || !this.editingCommentText.trim()) return;
    this.api.editComment(id, commentId, this.editingCommentText.trim()).subscribe({
      next: () => {
        this.editingCommentId.set(null);
        this.load(id);
      },
      error: (err: unknown) => this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 }),
    });
  }

  private run(call$: Observable<unknown>, after?: () => void): void {
    this.busy.set(true);
    call$.subscribe({
      next: () => {
        this.busy.set(false);
        after?.();
        this.toast.add({ severity: 'success', summary: 'Готово', detail: 'Изменения сохранены', life: 3000 });
        const id = this.request()?.id;
        if (id) this.load(id);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.add({ severity: 'error', summary: 'Ошибка', detail: extractError(err), life: 6000 });
      },
    });
  }

  statusLabel(s: string): any {
    return requestStatusLabels[s as RequestStatus] ?? s;
  }
  statusSeverity(s: string): any {
    return requestStatusSeverity[s as RequestStatus] ?? 'secondary';
  }
  itemStatusLabel(s: string): any {
    return itemStatusLabels[s as ItemStatus] ?? s;
  }
  itemStatusSeverity(s: string): any {
    return itemStatusSeverity[s as ItemStatus] ?? 'secondary';
  }
  priorityLabel(p: string): any {
    return priorityLabels[p as keyof typeof priorityLabels] ?? p;
  }
  prioritySeverity(p: string): any {
    return prioritySeverity[p as keyof typeof prioritySeverity] ?? 'secondary';
  }
  eventLabel(e: HistoryEventDto): any {
    return eventTypeLabels[e.eventType] ?? e.eventType;
  }
  eventSeverity(e: HistoryEventDto): any {
    return eventTypeSeverity[e.eventType] ?? 'secondary';
  }
  payloadText(e: HistoryEventDto): string {
    try {
      const obj = JSON.parse(e.payload) as Record<string, unknown>;
      return Object.entries(obj)
        .filter(([k]) => k !== 'requestId')
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
    } catch {
      return e.payload;
    }
  }
}
