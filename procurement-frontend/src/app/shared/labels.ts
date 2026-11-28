import { RequestPriority, RequestStatus, ItemStatus } from '../core/models/api';

export const requestStatusLabels: Record<RequestStatus, string> = {
  Draft: 'Черновик',
  OnApproval: 'На согласовании',
  Approved: 'Новая',
  PartiallyOrdered: 'Частично заказана',
  Ordered: 'Заказана',
  PartiallyDelivered: 'Частично поставлена',
  Delivered: 'Поставлена',
  Cancelled: 'Отменена',
};

export const requestStatusClass: Record<RequestStatus, string> = {
  Draft: 'gray',
  OnApproval: 'amber',
  Approved: 'blue',
  PartiallyOrdered: 'blue',
  Ordered: 'blue',
  PartiallyDelivered: 'teal',
  Delivered: 'green',
  Cancelled: 'red',
};

export const itemStatusLabels: Record<ItemStatus, string> = {
  New: 'Новая',
  Ordered: 'Заказана',
  Delivered: 'Поставлена',
  Cancelled: 'Отменена',
};

export const itemStatusClass: Record<ItemStatus, string> = {
  New: 'blue',
  Ordered: 'teal',
  Delivered: 'green',
  Cancelled: 'red',
};

export const priorityLabels: Record<RequestPriority, string> = {
  Low: 'Низкий',
  Normal: 'Обычный',
  High: 'Высокий',
  Critical: 'Срочно',
};

export const priorityClass: Record<RequestPriority, string> = {
  Low: 'gray',
  Normal: 'blue',
  High: 'amber',
  Critical: 'red',
};

export const eventTypeLabels: Record<string, string> = {
  RequestCreated: 'Заявка создана',
  RequestUpdated: 'Заявка изменена',
  RequestSubmitted: 'Отправлена на согласование',
  RequestApproved: 'Согласована',
  RequestRejected: 'Отклонена',
  RequestTakenInWork: 'Взята в работу',
  RequestCancelled: 'Отменена',
  ItemOrdered: 'Позиция заказана',
  ItemDelivered: 'Позиция поставлена',
  ItemCancelled: 'Позиция отменена',
  CommentAdded: 'Добавлен комментарий',
};

export function daysUntil(dateIso: string): number | null {
  const [y, m, d] = dateIso.split('T')[0].split('-').map(Number);
  if (!y) return null;
  const target = new Date(y, m - 1, d);
  const today = new Date();
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - t0.getTime()) / 86400000);
}

export function deadlineText(dateIso: string): { text: string; cls: string } {
  const days = daysUntil(dateIso);
  const date = dateIso.split('T')[0].split('-').reverse().join('.');
  if (days === null) return { text: date, cls: 'muted' };
  if (days < 0) return { text: `${date} · просрочено на ${-days} дн.`, cls: 'red' };
  if (days === 0) return { text: `${date} · сегодня`, cls: 'red' };
  if (days === 1) return { text: `${date} · завтра`, cls: 'amber' };
  return { text: `${date} · через ${days} дн.`, cls: 'muted' };
}
