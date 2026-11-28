import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginResponse, MeResponse } from '../models/api';

const STORAGE_KEY = 'procurement.auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly token = signal<string | null>(null);
  private readonly displayName = signal<string>('');
  private readonly userName = signal<string>('');
  private readonly roles = signal<string[]>([]);
  private readonly permissions = signal<string[]>([]);

  readonly isAuthenticated = computed(() => !!this.token());
  readonly userDisplayName = computed(() => this.displayName());
  private readonly meIdSignal = signal<string | null>(null);
  readonly meId = computed(() => this.meIdSignal());

  constructor() {
    this.restore();
    if (this.isAuthenticated()) {
      this.whoAmI().subscribe({
        next: (me) => this.meIdSignal.set(me?.id ?? null),
        error: () => this.meIdSignal.set(null),
      });
    }
  }

  login(userName: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { userName, password })
      .pipe(tap((res) => this.setSession(res)));
  }

  whoAmI(): Observable<MeResponse> {
    return this.http.get<MeResponse>(`${environment.apiUrl}/auth/me`);
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.token.set(null);
    this.displayName.set('');
    this.userName.set('');
    this.roles.set([]);
    this.permissions.set([]);
    this.meIdSignal.set(null);
  }

  getToken(): string | null {
    return this.token();
  }

  has(permission: string): boolean {
    return this.permissions().includes(permission);
  }

  hasAny(permissions: string[]): boolean {
    const owned = this.permissions();
    return permissions.some((p) => owned.includes(p));
  }

  private setSession(res: LoginResponse): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(res));
    this.token.set(res.accessToken);
    this.userName.set(res.userName);
    this.displayName.set(res.displayName);
    this.roles.set(res.roles ?? []);
    this.permissions.set(res.permissions ?? []);
    this.whoAmI()
      .subscribe({ next: (me) => this.meIdSignal.set(me?.id ?? null), error: () => {} });
  }

  private restore(): void {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const res = JSON.parse(raw) as LoginResponse;
      this.token.set(res.accessToken);
      this.userName.set(res.userName);
      this.displayName.set(res.displayName);
      this.roles.set(res.roles ?? []);
      this.permissions.set(res.permissions ?? []);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
}
