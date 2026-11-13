import { Routes } from '@angular/router';

import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { ShellComponent } from './features/layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'profile',
        title: 'My profile',
        loadComponent: () => import('./features/employees/employee-detail.component').then((m) => m.EmployeeDetailComponent),
      },
      {
        path: 'employees',
        canMatch: [roleGuard],
        data: { roles: ['Admin', 'Manager'] },
        loadChildren: () => import('./features/employees/employees.routes').then((m) => m.EMPLOYEE_ROUTES),
      },
      {
        path: 'timesheets',
        loadChildren: () => import('./features/timesheets/timesheets.routes').then((m) => m.TIMESHEET_ROUTES),
      },
      {
        path: 'pay-runs',
        canMatch: [roleGuard],
        data: { roles: ['Admin'] },
        loadChildren: () => import('./features/pay-runs/pay-runs.routes').then((m) => m.PAY_RUN_ROUTES),
      },
      {
        path: 'payslips/:id',
        title: 'Payslip',
        loadComponent: () => import('./features/payslips/payslip-view.component').then((m) => m.PayslipViewComponent),
      },
      {
        path: 'departments',
        title: 'Departments',
        canMatch: [roleGuard],
        data: { roles: ['Admin'] },
        loadComponent: () => import('./features/departments/department-list.component').then((m) => m.DepartmentListComponent),
      },
      {
        path: 'reports',
        title: 'Reports',
        canMatch: [roleGuard],
        data: { roles: ['Admin', 'Manager'] },
        loadComponent: () => import('./features/reports/payroll-report.component').then((m) => m.PayrollReportComponent),
      },
      {
        path: 'admin',
        title: 'Settings',
        canMatch: [roleGuard],
        data: { roles: ['Admin'] },
        loadComponent: () => import('./features/admin/admin-settings.component').then((m) => m.AdminSettingsComponent),
      },
      {
        path: 'forbidden',
        title: 'Access denied',
        loadComponent: () => import('./features/layout/forbidden.component').then((m) => m.ForbiddenComponent),
      },
      {
        path: '**',
        title: 'Not found',
        loadComponent: () => import('./features/layout/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
];
