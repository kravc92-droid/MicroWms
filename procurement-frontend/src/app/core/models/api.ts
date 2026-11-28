export type RequestStatus =
  | 'Draft'
  | 'OnApproval'
  | 'Approved'
  | 'PartiallyOrdered'
  | 'Ordered'
  | 'PartiallyDelivered'
  | 'Delivered'
  | 'Cancelled';

export type ItemStatus = 'New' | 'Ordered' | 'Delivered' | 'Cancelled';

export type RequestPriority = 'Low' | 'Normal' | 'High' | 'Critical';

export interface ItemDto {
  id: string;
  name: string;
  code?: string | null;
  url?: string | null;
  quantity: number;
  unit: string;
  status: ItemStatus;
  supplier?: string | null;
  supplierOrderNo?: string | null;
  orderedById?: string | null;
  orderedAtUtc?: string | null;
  expectedDeliveryDate?: string | null;
  deliveredAtUtc?: string | null;
  note?: string | null;
}

export interface ItemInput {
  name: string;
  code?: string | null;
  url?: string | null;
  quantity: number;
  unit: string;
  note?: string | null;
}

export interface CommentDto {
  id: string;
  itemId?: string | null;
  authorId: string;
  text: string;
  createdAtUtc: string;
  editedAtUtc?: string | null;
}

export interface HistoryEventDto {
  id: string;
  itemId?: string | null;
  userId: string;
  eventType: string;
  payload: string;
  createdAtUtc: string;
}

export interface RequestSummary {
  id: string;
  number: string;
  title: string;
  status: RequestStatus;
  priority: RequestPriority;
  requiredByDate: string;
  departmentId: string;
  createdById: string;
  createdAtUtc: string;
  assignedBuyerId?: string | null;
  itemsCount: number;
  activeItemsCount: number;
  createdByName?: string | null;
  assignedBuyerName?: string | null;
}

export interface RequestDetail {
  id: string;
  number: string;
  title: string;
  status: RequestStatus;
  priority: RequestPriority;
  requiredByDate: string;
  departmentId: string;
  createdById: string;
  createdAtUtc: string;
  assignedBuyerId?: string | null;
  approvedById?: string | null;
  approvedAtUtc?: string | null;
  cancellationReason?: string | null;
  items: ItemDto[];
  comments: CommentDto[];
  events: HistoryEventDto[];
  createdByName?: string | null;
  assignedBuyerName?: string | null;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
}

export interface RequestFilter {
  search?: string | null;
  status?: RequestStatus | null;
  priority?: RequestPriority | null;
  departmentId?: string | null;
  requiredByFrom?: string | null;
  requiredByTo?: string | null;
  page?: number;
  pageSize?: number;
}

export interface LoginResponse {
  accessToken: string;
  userName: string;
  displayName: string;
  roles: string[];
  permissions: string[];
}

export interface MeResponse {
  id: string;
  userName: string;
  displayName: string;
  roles: string[];
  permissions: string[];
}

export interface UserDto {
  id: string;
  userName: string;
  displayName: string;
  email?: string | null;
  departmentId?: string | null;
  roles: string[];
}

export interface CreateUserCommand {
  userName: string;
  password: string;
  displayName: string;
  email?: string | null;
  departmentId?: string | null;
  roles: string[];
}

export interface UpdateUserCommand {
  userId: string;
  departmentId?: string | null;
  roles?: string[] | null;
  newPassword?: string | null;
  clearDepartment?: boolean;
}

export interface DepartmentDto {
  id: string;
  name: string;
}

export interface RoleDto {
  name: string;
  permissions: string[];
}

export interface AuditEntryDto {
  id: string;
  userId?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  changes: string;
  createdAtUtc: string;
  ipAddress?: string | null;
}
