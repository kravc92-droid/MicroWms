import { Component, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Observable } from 'rxjs';
import { RequestsService } from '../requests.service';
import { extractError } from '../../shared/error';
import { ToastService } from '../../shared/toast';
import { AuthService } from '../../core/auth/auth.service';
import { Permissions } from '../../core/permissions';
import {
  ItemDto,
  RequestDetail as RequestDetailModel,
  RequestStatus,
} from '../../core/models/api';
import {
  requestStatusLabels,
  requestStatusClass,
  itemStatusLabels,
  itemStatusClass,
  priorityLabels,
  priorityClass,
  eventTypeLabels,
  deadlineText,
} from '../../shared/labels';

function toIsoDate(value: string): string | null {
  return value ? value.split('T')[0] : null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return '?';
  const first = parts[0][0] ?? '';
  const second = parts[1]?.[0] ?? '';
  return (first + second).toUpperCase();
}

@Component({
  selector: 'app-request-detail',
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    @if (request(); as r) {
      <a routerLink="/requests/mine" class="back-link">← К списку</a>

      <div class="detail-head card">
        <div class="head-row">
          <div class="head-title">
            <div class="head-tags">
              <span class="number">{{ r.number }}</span>
              <span class="tag" [class]="statusClass(r.status)">{{ statusLabel(r.status) }}</span>
              <span class="tag" [class]="priorityClass(r.priority)">{{ priorityLabels[r.priority] ?? r.priority }}</span>
            </div>
            <h2>{{ r.title }}</h2>
            <div class="meta">
              <span>Инициатор: {{ r.createdByName ?? '—' }}</span>
              <span>·</span>
              <span>Создана {{ r.createdAtUtc | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}</span>
              <span>·</span>
              <span [class]="'dl ' + deadline(r.requiredByDate).cls">Нужно к {{ deadline(r.requiredByDate).text }}</span>
              @if (r.assignedBuyerName) {
                <span>·</span>
                <span>Ответственный: {{ r.assignedBuyerName }}@if (isMe(r.assignedBuyerId)) {<b> (вы)</b>}</span>
              }
            </div>
          </div>
          <div class="head-actions">
            @if (canEdit(r)) {
              <a class="btn secondary" [routerLink]="['/requests', r.id, 'edit']">Редактировать</a>
            }
            @if (canSubmit(r)) {
              <button class="btn success" [disabled]="busy()" (click)="submit()">Отправить</button>
            }
            @if (canApprove(r)) {
              <button class="btn success" [disabled]="busy()" (click)="approve()">Согласовать</button>
              <button class="btn secondary" [disabled]="busy()" (click)="rejectDialog = true">Отклонить</button>
            }
            @if (canTake(r)) {
              <button class="btn" [disabled]="busy()" (click)="takeInWork()">
                {{ r.assignedBuyerId ? 'Перехватить' : 'Взять в работу' }}
              </button>
            }
            @if (canCancel(r)) {
              <button class="btn danger ghost" (click)="cancelRequestDialog = true">Отменить заявку</button>
            }
          </div>
        </div>
        @if (r.cancellationReason) {
          <p class="cancel-reason">Причина отмены: {{ r.cancellationReason }}</p>
        }
      </div>

      <div class="detail-grid">
        <div class="detail-main">
          <div class="card">
            <h3>Позиции ({{ orderableCount(r) }} из {{ r.items.length }} не заказаны)</h3>
            @for (item of r.items; track item.id) {
              <div class="item-row">
                @if (showCheckbox(r, item)) {
                  <input
                    type="checkbox"
                    [checked]="selected().has(item.id)"
                    (change)="toggleItem(item.id, $any($event.target).checked)"
                  />
                }
                <div class="item-info">
                  <div class="item-name">
                    {{ item.name }}
                    @if (item.url) {
                      <a [href]="item.url" target="_blank" rel="noopener" class="item-link">ссылка ↗</a>
                    }
                  </div>
                  <div class="muted">
                    {{ item.quantity }} {{ item.unit }}
                    @if (item.code) { · код: {{ item.code }} }
                    @if (item.note) { · {{ item.note }} }
                  </div>
                  @if (item.supplier) {
                    <div class="muted">
                      {{ item.supplier }}
                      @if (item.supplierOrderNo) { · № {{ item.supplierOrderNo }} }
                      @if (item.expectedDeliveryDate) { · ожидается {{ item.expectedDeliveryDate | date: 'dd.MM.yyyy' }} }
                    </div>
                  }
                </div>
                <div class="item-side">
                  <span class="tag" [class]="itemClass(item.status)">{{ itemStatusLabel(item.status) }}</span>
                  @if (auth.has(Permissions.PurchasingMarkDelivered) && item.status === 'Ordered') {
                    <button class="btn small success" [disabled]="busy()" (click)="deliver(item.id)">Поставлено</button>
                  }
                  @if (auth.has(Permissions.PurchasingCancelItem) && (item.status === 'New' || item.status === 'Ordered') && r.status !== 'Draft') {
                    <button class="btn ghost small danger-text" (click)="openCancelItemDialog(item.id)">Отменить</button>
                  }
                </div>
              </div>
            } @empty {
              <p class="muted">Позиций нет.</p>
            }
          </div>

          <div class="card">
            <h3>Комментарии</h3>
            @for (c of r.comments; track c.id) {
              <div class="comment-row">
                <span class="avatar">{{ initialsOf(authorName(r, c.authorId)) }}</span>
                <div class="comment-body">
                  <div class="comment-meta">
                    <b>{{ authorName(r, c.authorId) }}</b>
                    <span class="muted">{{ c.createdAtUtc | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}</span>
                    @if (c.editedAtUtc) {<span class="muted">изменён</span>}
                    @if (isMe(c.authorId) && editingCommentId() !== c.id) {
                      <button class="btn link small" (click)="startEditComment(c.id, c.text)">Изменить</button>
                    }
                  </div>
                  @if (editingCommentId() === c.id) {
                    <div class="comment-edit">
                      <input type="text" [(ngModel)]="editingCommentText" (keyup.enter)="saveComment(c.id)" />
                      <button class="btn small" [disabled]="busy()" (click)="saveComment(c.id)">OK</button>
                      <button class="btn secondary small" (click)="editingCommentId.set(null)">Отмена</button>
                    </div>
                  } @else {
                    <div>{{ c.text }}</div>
                  }
                </div>
              </div>
            } @empty {
              <p class="muted">Комментариев пока нет.</p>
            }
            @if (auth.has(Permissions.CommentsAdd)) {
              <div class="add-comment">
                <textarea rows="2" [(ngModel)]="newComment" placeholder="Новый комментарий…"></textarea>
                <button class="btn" [disabled]="busy() || !newComment.trim()" (click)="addComment()">Отправить</button>
              </div>
            }
          </div>
        </div>

        @if (showBulkPanel(r)) {
          <div class="card side-panel">
            <h3>Отметить заказанными</h3>
            <p class="muted">Отмечено: {{ selected().size }} из {{ orderableCount(r) }}</p>
            @if (selected().size > 0) {
              <button class="btn link small" (click)="clearSelection()">Снять выделение</button>
            }
            <label class="field">
              Поставщик *
              <input type="text" [(ngModel)]="bulkSupplier" placeholder="Например: Ozon" />
            </label>
            <label class="field">
              № заказа
              <input type="text" [(ngModel)]="bulkOrderNo" />
            </label>
            <label class="field">
              Ожидаемая поставка
              <input type="date" [(ngModel)]="bulkDate" />
            </label>
            <button
              class="btn full"
              [disabled]="busy() || selected().size === 0 || !bulkSupplier.trim()"
              (click)="orderSelected()"
            >
              {{ busy() ? '…' : 'Заказать (' + selected().size + ')' }}
            </button>
          </div>
        }

        <div class="card side-panel">
          <h3>История</h3>
          <ul class="history-list">
            @for (e of r.events; track e.id) {
              <li>
                <div class="history-dot"></div>
                <div>
                  <div>{{ eventLabel(e.eventType) }}</div>
                  <div class="muted">
                    {{ e.createdAtUtc | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}
                    @if (payloadText(e)) { · {{ payloadText(e) }} }
                  </div>
                </div>
              </li>
            } @empty {
              <li class="muted">Событий нет.</li>
            }
          </ul>
        </div>
      </div>
    } @else {
      <p class="muted">Загрузка…</p>
    }

    @if (rejectDialog) {
      <div class="overlay" (click)="rejectDialog = false">
        <div class="dialog" (click)="$event.stopPropagation()">
          <h3>Отклонение заявки</h3>
          <div class="dialog-body">
            <label class="field">Причина *<textarea rows="3" [(ngModel)]="rejectReason"></textarea></label>
          </div>
          <div class="dialog-actions">
            <button class="btn secondary" (click)="rejectDialog = false">Отмена</button>
            <button class="btn" [disabled]="busy() || !rejectReason.trim()" (click)="confirmReject()">Отклонить</button>
          </div>
        </div>
      </div>
    }

    @if (cancelRequestDialog) {
      <div class="overlay" (click)="cancelRequestDialog = false">
        <div class="dialog" (click)="$event.stopPropagation()">
          <h3>Отмена заявки</h3>
          <div class="dialog-body">
            <label class="field">Причина *<textarea rows="3" [(ngModel)]="cancelReason"></textarea></label>
          </div>
          <div class="dialog-actions">
            <button class="btn secondary" (click)="cancelRequestDialog = false">Назад</button>
            <button class="btn danger" [disabled]="busy() || !cancelReason.trim()" (click)="confirmCancelRequest()">Отменить заявку</button>
          </div>
        </div>
      </div>
    }

    @if (cancelItemDialog) {
      <div class="overlay" (click)="cancelItemDialog = false">
        <div class="dialog" (click)="$event.stopPropagation()">
          <h3>Отмена позиции</h3>
          <div class="dialog-body">
            <label class="field">Причина *<textarea rows="3" [(ngModel)]="cancelItemReason"></textarea></label>
          </div>
          <div class="dialog-actions">
            <button class="btn secondary" (click)="cancelItemDialog = false">Назад</button>
            <button class="btn danger" [disabled]="busy() || !cancelItemReason.trim()" (click)="confirmCancelItem()">Отменить позицию</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .back-link { display: inline-block; margin-bottom: 0.75rem; }
      .head-row { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
      .head-tags { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.35rem; }
      .head-tags .number { font-weight: 700; color: var(--muted); letter-spacing: 0.02em; }
      .meta { display: flex; gap: 0.4rem; flex-wrap: wrap; color: var(--muted); font-size: 0.85rem; margin-top: 0.35rem; }
      .head-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: flex-start; }
      .cancel-reason { color: var(--danger); margin: 0.75rem 0 0; }
      .detail-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 18rem;
        gap: 1rem;
        align-items: start;
      }
      .detail-main { min-width: 0; }
      .side-panel { position: sticky; top: 4.5rem; }
      .side-panel .field { margin-top: 0.5rem; }
      .btn.full { width: 100%; justify-content: center; margin-top: 0.75rem; }
      .item-row {
        display: flex;
        gap: 0.75rem;
        align-items: flex-start;
        padding: 0.6rem 0;
        border-bottom: 1px solid var(--border);
      }
      .item-row:last-of-type { border-bottom: none; }
      .item-row input[type='checkbox'] { margin-top: 0.3rem; width: 1rem; height: 1rem; }
      .item-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.15rem; }
      .item-name { font-weight: 600; }
      .item-link { font-weight: 400; font-size: 0.85rem; margin-left: 0.35rem; }
      .item-side { display: flex; flex-direction: column; align-items: flex-end; gap: 0.35rem; }
      .danger-text { color: var(--danger); }
      .btn.ghost.danger-text:hover { background: var(--danger-soft); }
      .comment-row { display: flex; gap: 0.6rem; margin-bottom: 0.85rem; }
      .avatar {
        flex: none;
        width: 2rem; height: 2rem;
        border-radius: 50%;
        background: var(--primary-soft);
        color: var(--primary);
        font-size: 0.75rem;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .comment-body { min-width: 0; flex: 1; }
      .comment-meta { display: flex; gap: 0.5rem; align-items: baseline; font-size: 0.85rem; margin-bottom: 0.15rem; }
      .comment-edit { display: flex; gap: 0.4rem; }
      .comment-edit input { flex: 1; }
      .add-comment { display: flex; gap: 0.5rem; margin-top: 0.5rem; align-items: flex-start; }
      .add-comment textarea { flex: 1; }
      .history-list { list-style: none; margin: 0; padding: 0; }
      .history-list li {
        display: flex;
        gap: 0.6rem;
        padding: 0.45rem 0;
        border-bottom: 1px dashed var(--border);
        font-size: 0.85rem;
      }
      .history-list li:last-child { border-bottom: none; }
      .history-dot {
        flex: none;
        width: 0.5rem; height: 0.5rem;
        border-radius: 50%;
        background: var(--primary);
        margin-top: 0.35rem;
      }
      .dl.red { color: var(--danger); font-weight: 600; }
      .dl.amber { color: var(--warn); }
      .dl.muted { color: var(--muted); }
      @media (max-width: 900px) {
        .detail-grid { grid-template-columns: 1fr; }
        .side-panel { position: static; }
      }
    `,
  ],
})
export class RequestDetail {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  protected readonly Permissions = Permissions;
  private readonly api = inject(RequestsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly priorityLabels = priorityLabels;
  readonly request = signal<RequestDetailModel | null>(null);
  readonly busy = signal(false);
  readonly selected = signal<Set<string>>(new Set());

  readonly editingCommentId = signal<string | null>(null);
  editingCommentText = '';
  newComment = '';

  rejectDialog = false;
  rejectReason = '';

  cancelRequestDialog = false;
  cancelReason = '';

  cancelItemDialog = false;
  cancelItemId: string | null = null;
  cancelItemReason = '';

  bulkSupplier = '';
  bulkOrderNo = '';
  bulkDate = '';

  constructor() {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.load(id);
  }

  load(id: string): void {
    this.api.byId(id).subscribe({
      next: (r) => {
        this.request.set(r);
        this.selected.set(new Set());
      },
      error: () => void this.router.navigate(['/requests/mine']),
    });
  }

  isMe(userId?: string | null): boolean {
    return !!userId && userId === this.auth.meId();
  }

  canEdit(r: RequestDetailModel): boolean {
    if (r.status !== 'Draft') return false;
    return (
      this.auth.has(Permissions.RequestsEditAll) ||
      (this.auth.has(Permissions.RequestsEditOwn) && r.createdById === this.auth.meId())
    );
  }

  canSubmit(r: RequestDetailModel): boolean {
    return this.canEdit(r);
  }

  canApprove(r: RequestDetailModel): boolean {
    return r.status === 'OnApproval' && this.auth.has(Permissions.ApprovalsDecide);
  }

  canTake(r: RequestDetailModel): boolean {
    const s = r.status;
    const allowed =
      s === 'Approved' || s === 'PartiallyOrdered' || s === 'Ordered' || s === 'PartiallyDelivered';
    return allowed && this.auth.has(Permissions.PurchasingTake) && !this.isMe(r.assignedBuyerId);
  }

  canCancel(r: RequestDetailModel): boolean {
    const s = r.status;
    if (s === 'Draft' || s === 'Cancelled' || s === 'Delivered') return false;
    return (
      this.auth.has(Permissions.RequestsCancelAll) ||
      (this.auth.has(Permissions.RequestsCancelOwn) && r.createdById === this.auth.meId())
    );
  }

  orderableCount(r: RequestDetailModel): number {
    return r.items.filter((i) => i.status === 'New').length;
  }

  showCheckbox(r: RequestDetailModel, item: ItemDto): boolean {
    return (
      this.auth.has(Permissions.PurchasingMarkOrdered) &&
      item.status === 'New' &&
      r.status !== 'Draft'
    );
  }

  showBulkPanel(r: RequestDetailModel): boolean {
    return (
      this.auth.has(Permissions.PurchasingMarkOrdered) &&
      r.status !== 'Draft' &&
      this.orderableCount(r) > 0
    );
  }

  toggleItem(id: string, checked: boolean): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  clearSelection(): void {
    this.selected.set(new Set());
  }

  orderSelected(): void {
    const r = this.request();
    const ids = [...this.selected()];
    if (!r || ids.length === 0 || !this.bulkSupplier.trim()) return;
    this.busy.set(true);
    let done = 0;
    let failed = 0;
    for (const itemId of ids) {
      this.api
        .markOrdered(r.id, itemId, {
          supplier: this.bulkSupplier.trim(),
          supplierOrderNo: this.bulkOrderNo.trim() || null,
          expectedDeliveryDate: toIsoDate(this.bulkDate),
        })
        .subscribe({
          next: () => {
            done += 1;
            this.finishBulk(r.id, done, failed, ids.length);
          },
          error: () => {
            failed += 1;
            this.finishBulk(r.id, done, failed, ids.length);
          },
        });
    }
  }

  private finishBulk(id: string, done: number, failed: number, total: number): void {
    if (done + failed < total) return;
    this.busy.set(false);
    if (done > 0) this.toast.success(`Заказано позиций: ${done}${failed ? `, ошибок: ${failed}` : ''}`);
    if (failed > 0 && done === 0) this.toast.error('Не удалось заказать позиции');
    this.load(id);
  }

  deliver(itemId: string): void {
    const id = this.request()?.id;
    if (!id) return;
    this.busy.set(true);
    this.api.markDelivered(id, itemId).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Позиция отмечена поставленной');
        this.load(id);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.error(extractError(err));
      },
    });
  }

  submit(): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.submit(id), 'Заявка отправлена');
  }

  approve(): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.approve(id), 'Заявка согласована');
  }

  takeInWork(): void {
    const id = this.request()?.id;
    if (!id) return;
    this.run(this.api.takeInWork(id), 'Заявка взята в работу');
  }

  confirmReject(): void {
    const id = this.request()?.id;
    if (!id || !this.rejectReason.trim()) return;
    this.run(
      this.api.reject(id, this.rejectReason.trim()),
      'Заявка отклонена',
      () => (this.rejectDialog = false),
    );
  }

  confirmCancelRequest(): void {
    const id = this.request()?.id;
    if (!id || !this.cancelReason.trim()) return;
    this.run(
      this.api.cancel(id, this.cancelReason.trim()),
      'Заявка отменена',
      () => (this.cancelRequestDialog = false),
    );
  }

  openCancelItemDialog(itemId: string): void {
    this.cancelItemId = itemId;
    this.cancelItemReason = '';
    this.cancelItemDialog = true;
  }

  confirmCancelItem(): void {
    const id = this.request()?.id;
    if (!id || !this.cancelItemId || !this.cancelItemReason.trim()) return;
    this.run(
      this.api.cancelItem(id, this.cancelItemId, this.cancelItemReason.trim()),
      'Позиция отменена',
      () => (this.cancelItemDialog = false),
    );
  }

  addComment(): void {
    const id = this.request()?.id;
    if (!id || !this.newComment.trim()) return;
    this.run(
      this.api.addComment(id, this.newComment.trim()),
      'Комментарий добавлен',
      () => (this.newComment = ''),
    );
  }

  startEditComment(commentId: string, text: string): void {
    this.editingCommentId.set(commentId);
    this.editingCommentText = text;
  }

  saveComment(commentId: string): void {
    const id = this.request()?.id;
    if (!id || !this.editingCommentText.trim()) return;
    this.run(
      this.api.editComment(id, commentId, this.editingCommentText.trim()),
      'Комментарий изменён',
      () => this.editingCommentId.set(null),
    );
  }

  private run(call$: Observable<unknown>, message: string, after?: () => void): void {
    this.busy.set(true);
    call$.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(message);
        after?.();
        const id = this.request()?.id;
        if (id) this.load(id);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.toast.error(extractError(err));
      },
    });
  }

  authorName(r: RequestDetailModel, authorId: string): string {
    if (r.createdById === authorId) return r.createdByName ?? 'Пользователь';
    if (r.assignedBuyerId === authorId) return r.assignedBuyerName ?? 'Закупщик';
    return 'Пользователь';
  }

  initialsOf(name: string): string {
    return initials(name);
  }

  statusLabel(s: RequestStatus): string {
    return requestStatusLabels[s] ?? s;
  }
  statusClass(s: RequestStatus): string {
    return requestStatusClass[s] ?? 'gray';
  }
  itemStatusLabel(s: string): string {
    return itemStatusLabels[s as keyof typeof itemStatusLabels] ?? s;
  }
  itemClass(s: string): string {
    return itemStatusClass[s as keyof typeof itemStatusClass] ?? 'gray';
  }
  priorityClass(s: keyof typeof priorityLabels): string {
    return priorityClass[s] ?? 'gray';
  }
  eventLabel(t: string): string {
    return eventTypeLabels[t] ?? t;
  }
  payloadText(e: { eventType: string; payload: string }): string {
    if (!e.payload || e.payload === '{}') return '';
    try {
      const parsed = JSON.parse(e.payload) as Record<string, unknown>;
      return Object.values(parsed)
        .filter((v) => typeof v === 'string' && v.length > 0)
        .slice(0, 2)
        .join(' · ');
    } catch {
      return '';
    }
  }
  deadline(d: string): { text: string; cls: string } {
    return deadlineText(d);
  }
}
