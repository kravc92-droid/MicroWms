import { Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/auth/auth.guard';
import { Permissions } from './core/permissions';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/layout/layout').then((m) => m.Layout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'requests/mine' },
      {
        path: 'requests/mine',
        loadComponent: () =>
          import('./features/requests/request-list').then((m) => m.RequestList),
        data: { mode: 'mine' },
      },
      {
        path: 'requests/queue',
        canActivate: [permissionGuard(Permissions.RequestsViewAll)],
        loadComponent: () =>
          import('./features/requests/request-list').then((m) => m.RequestList),
        data: { mode: 'queue' },
      },
      {
        path: 'requests/new',
        canActivate: [permissionGuard(Permissions.RequestsCreate)],
        loadComponent: () =>
          import('./features/requests/request-form').then((m) => m.RequestForm),
      },
      {
        path: 'requests/:id/edit',
        loadComponent: () =>
          import('./features/requests/request-form').then((m) => m.RequestForm),
      },
      {
        path: 'deliveries',
        canActivate: [permissionGuard(Permissions.PurchasingMarkDelivered)],
        loadComponent: () =>
          import('./features/requests/deliveries').then((m) => m.Deliveries),
      },
      {
        path: 'requests/:id',
        loadComponent: () =>
          import('./features/requests/request-detail').then((m) => m.RequestDetail),
      },
      {
        path: 'admin/users',
        canActivate: [permissionGuard(Permissions.AdminUsers)],
        loadComponent: () => import('./features/admin/admin-users').then((m) => m.AdminUsers),
      },
      {
        path: 'admin/roles',
        canActivate: [permissionGuard(Permissions.AdminRoles)],
        loadComponent: () => import('./features/admin/admin-roles').then((m) => m.AdminRoles),
      },
      {
        path: 'admin/departments',
        canActivate: [permissionGuard(Permissions.AdminDepartments)],
        loadComponent: () =>
          import('./features/admin/admin-departments').then((m) => m.AdminDepartments),
      },
      {
        path: 'admin/audit',
        canActivate: [permissionGuard(Permissions.AdminAudit)],
        loadComponent: () => import('./features/admin/admin-audit').then((m) => m.AdminAudit),
      },
    ],
  },
  { path: '**', redirectTo: 'requests/mine' },
];
