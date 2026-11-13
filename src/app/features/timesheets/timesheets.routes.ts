import { Routes } from '@angular/router';

import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const TIMESHEET_ROUTES: Routes = [
  {
    path: '',
    title: 'Timesheets',
    loadComponent: () => import('./timesheet-list.component').then((m) => m.TimesheetListComponent),
  },
  {
    path: 'new',
    title: 'New timesheet',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./timesheet-form.component').then((m) => m.TimesheetFormComponent),
  },
  {
    path: ':id',
    title: 'Timesheet',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./timesheet-form.component').then((m) => m.TimesheetFormComponent),
  },
];
