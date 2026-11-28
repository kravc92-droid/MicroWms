import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AuditEntryDto,
  CreateUserCommand,
  DepartmentDto,
  RoleDto,
  UpdateUserCommand,
  UserDto,
} from '../core/models/api';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/admin`;

  users(): Observable<UserDto[]> {
    return this.http.get<UserDto[]>(`${this.base}/users`);
  }

  createUser(command: CreateUserCommand): Observable<UserDto> {
    return this.http.post<UserDto>(`${this.base}/users`, command);
  }

  updateUser(command: UpdateUserCommand): Observable<void> {
    return this.http.put<void>(`${this.base}/users/${command.userId}`, command);
  }

  departments(): Observable<DepartmentDto[]> {
    return this.http.get<DepartmentDto[]>(`${this.base}/departments`);
  }

  createDepartment(name: string): Observable<DepartmentDto> {
    return this.http.post<DepartmentDto>(`${this.base}/departments`, { name });
  }

  renameDepartment(id: string, name: string): Observable<void> {
    return this.http.put<void>(`${this.base}/departments/${id}`, {
      departmentId: id,
      name,
    });
  }

  roles(): Observable<RoleDto[]> {
    return this.http.get<RoleDto[]>(`${this.base}/roles`);
  }

  setRolePermissions(roleName: string, permissions: string[]): Observable<RoleDto> {
    return this.http.put<RoleDto>(
      `${this.base}/roles/${encodeURIComponent(roleName)}/permissions`,
      { roleName, permissions },
    );
  }

  audit(page = 1, pageSize = 50, entityType?: string): Observable<AuditEntryDto[]> {
    let params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));
    if (entityType) params = params.set('entityType', entityType);
    return this.http.get<AuditEntryDto[]>(`${this.base}/audit`, { params });
  }
}
