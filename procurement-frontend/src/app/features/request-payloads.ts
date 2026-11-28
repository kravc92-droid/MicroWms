import { ItemInput } from '../core/models/api';

export interface CreateRequestPayload {
  title: string;
  priority: string;
  requiredByDate: string;
  departmentId?: string | null;
  items: ItemInput[];
}

export interface UpdateRequestPayload {
  requestId: string;
  title: string;
  priority: string;
  requiredByDate: string;
  items: ItemInput[] | null;
}

export interface ItemCommand {
  requestId: string;
  itemId: string;
  supplier?: string | null;
  supplierOrderNo?: string | null;
  expectedDeliveryDate?: string | null;
  reason?: string | null;
}
