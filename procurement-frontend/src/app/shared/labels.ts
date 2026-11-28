import { RequestPriority, RequestStatus, ItemStatus } from '../core/models/api';

export const requestStatusLabels: Record<RequestStatus, any> = {
  Draft: 'Черновик',
  OnApproval: 'На согласовании',
  Approved: 'Согласована',
  PartiallyOrdered: 'Частично заказана',
  Ordered: 'Заказана',
  PartiallyDelivered: 'Частично поставлена',
  Delivered: 'Поставлена',
  Cancelled: 'Отменена',
};

export const requestStatusSeverity: Record<RequestStatus, any> = {
  Draft: 'secondary',
  OnApproval: 'warn',
  Approved: 'info',
  PartiallyOrdered: 'info',
  Ordered: 'info',
  PartiallyDelivered: 'info',
  Delivered: 'success',
  Cancelled: 'danger',
};

export const itemStatusLabels: Record<ItemStatus, any> = {
  New: 'Новая',
  Ordered: 'Заказана',
  Delivered: 'Поставлена',
  Cancelled: 'Отменена',
};

export const itemStatusSeverity: Record<ItemStatus, any> = {
  New: 'secondary',
  Ordered: 'info',
  Delivered: 'success',
  Cancelled: 'danger',
};

export const priorityLabels: Record<RequestPriority, any> = {
  Low: 'Низкий',
  Normal: 'Обычный',
  High: 'Высокий',
  Critical: 'Критический',
};

export const prioritySeverity: Record<RequestPriority, any> = {
  Low: 'secondary',
  Normal: 'info',
  High: 'warn',
  Critical: 'danger',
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

export const eventTypeSeverity: Record<string, string> = {
  RequestCreated: 'secondary',
  RequestUpdated: 'secondary',
  RequestSubmitted: 'info',
  RequestApproved: 'success',
  RequestRejected: 'danger',
  RequestTakenInWork: 'info',
  RequestCancelled: 'danger',
  ItemOrdered: 'info',
  ItemDelivered: 'success',
  ItemCancelled: 'danger',
  CommentAdded: 'secondary',
};
