import { Routes } from '@angular/router';

export const PAY_RUN_ROUTES: Routes = [
  {
    path: '',
    title: 'Pay runs',
    loadComponent: () => import('./pay-run-list.component').then((m) => m.PayRunListComponent),
  },
  {
    path: ':id',
    title: 'Pay run',
    loadComponent: () => import('./pay-run-detail.component').then((m) => m.PayRunDetailComponent),
  },
];
