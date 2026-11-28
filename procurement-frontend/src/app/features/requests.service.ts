import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CommentDto,
  ItemInput,
  PagedResult,
  RequestDetail,
  RequestFilter,
  RequestSummary,
} from '../core/models/api';
import { CreateRequestPayload, UpdateRequestPayload, ItemCommand } from './request-payloads';

@Injectable({ providedIn: 'root' })
export class RequestsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/requests`;

  mine(filter: RequestFilter): Observable<PagedResult<RequestSummary>> {
    return this.http.get<PagedResult<RequestSummary>>(`${this.base}/mine`, {
      params: this.toParams(filter),
    });
  }

  queue(filter: RequestFilter): Observable<PagedResult<RequestSummary>> {
    return this.http.get<PagedResult<RequestSummary>>(`${this.base}/queue`, {
      params: this.toParams(filter),
    });
  }

  byId(id: string): Observable<RequestDetail> {
    return this.http.get<RequestDetail>(`${this.base}/${id}`);
  }

  create(payload: CreateRequestPayload): Observable<RequestSummary> {
    return this.http.post<RequestSummary>(this.base, payload);
  }

  update(id: string, payload: UpdateRequestPayload): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}`, payload);
  }

  submit(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/submit`, {});
  }

  cancel(id: string, reason: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/cancel`, { requestId: id, reason });
  }

  takeInWork(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/take`, {});
  }

  approve(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/approve`, {});
  }

  reject(id: string, reason: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/reject`, { requestId: id, reason });
  }

  markOrdered(id: string, itemId: string, command: Omit<ItemCommand, 'requestId' | 'itemId'>): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/items/${itemId}/order`, {
      requestId: id,
      itemId,
      ...command,
    });
  }

  markDelivered(id: string, itemId: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/items/${itemId}/deliver`, {});
  }

  cancelItem(id: string, itemId: string, reason: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/items/${itemId}/cancel`, {
      requestId: id,
      itemId,
      reason,
    });
  }

  addComment(id: string, text: string, itemId?: string | null): Observable<CommentDto> {
    return this.http.post<CommentDto>(`${this.base}/${id}/comments`, {
      requestId: id,
      itemId: itemId ?? null,
      text,
    });
  }

  editComment(id: string, commentId: string, text: string): Observable<void> {
    return this.http.put<void>(`${this.base}/${id}/comments/${commentId}`, {
      requestId: id,
      commentId,
      text,
    });
  }

  private toParams(filter: RequestFilter): HttpParams {
    let params = new HttpParams();
    if (filter.search) params = params.set('search', filter.search);
    if (filter.status) params = params.set('status', filter.status);
    if (filter.priority) params = params.set('priority', filter.priority);
    if (filter.departmentId) params = params.set('departmentId', filter.departmentId);
    if (filter.requiredByFrom) params = params.set('requiredByFrom', filter.requiredByFrom);
    if (filter.requiredByTo) params = params.set('requiredByTo', filter.requiredByTo);
    params = params.set('page', String(filter.page ?? 1));
    params = params.set('pageSize', String(filter.pageSize ?? 20));
    return params;
  }
}
