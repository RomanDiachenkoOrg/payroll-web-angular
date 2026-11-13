import { Routes } from '@angular/router';

import { roleGuard } from '../../core/guards/auth.guard';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const EMPLOYEE_ROUTES: Routes = [
  {
    path: '',
    title: 'Employees',
    loadComponent: () => import('./employee-list.component').then((m) => m.EmployeeListComponent),
  },
  {
    path: 'new',
    title: 'New employee',
    canMatch: [roleGuard],
    canDeactivate: [unsavedChangesGuard],
    data: { roles: ['Admin'] },
    loadComponent: () => import('./employee-form.component').then((m) => m.EmployeeFormComponent),
  },
  {
    path: ':id/edit',
    title: 'Edit employee',
    canMatch: [roleGuard],
    canDeactivate: [unsavedChangesGuard],
    data: { roles: ['Admin'] },
    loadComponent: () => import('./employee-form.component').then((m) => m.EmployeeFormComponent),
  },
  {
    path: ':id',
    title: 'Employee',
    loadComponent: () => import('./employee-detail.component').then((m) => m.EmployeeDetailComponent),
  },
];
