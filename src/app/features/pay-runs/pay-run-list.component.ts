import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';

import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { PayRun } from '../../core/models';
import { NotificationService } from '../../core/services/notification.service';
import { PayRunService } from '../../core/services/pay-run.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { PeriodPipe } from '../../shared/pipes/period.pipe';
import { CreatePayRunDialogComponent } from './create-pay-run-dialog.component';

@Component({
  selector: 'app-pay-run-list',
  imports: [CurrencyPipe, DatePipe, MatTableModule, MatButtonModule, MatIconModule, PageHeaderComponent, StatusChipComponent, PeriodPipe],
  template: `
    <app-page-header title="Pay runs" subtitle="Monthly payroll: Draft → Calculated → Approved → Paid">
      <button mat-flat-button (click)="create()" data-testid="new-pay-run"><mat-icon>add</mat-icon>New pay run</button>
    </app-page-header>

    <div class="table-wrap">
      <table mat-table [dataSource]="runs()">
        <ng-container matColumnDef="period">
          <th mat-header-cell *matHeaderCellDef>Period</th>
          <td mat-cell *matCellDef="let r">{{ r.period | period }}</td>
        </ng-container>
        <ng-container matColumnDef="payDate">
          <th mat-header-cell *matHeaderCellDef>Pay date</th>
          <td mat-cell *matCellDef="let r">{{ r.payDate | date: 'mediumDate' }}</td>
        </ng-container>
        <ng-container matColumnDef="employees">
          <th mat-header-cell *matHeaderCellDef class="num">Employees</th>
          <td mat-cell *matCellDef="let r" class="num">{{ r.totals?.employees ?? '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="gross">
          <th mat-header-cell *matHeaderCellDef class="num">Gross</th>
          <td mat-cell *matCellDef="let r" class="num">{{ r.totals ? (r.totals.gross | currency: 'USD') : '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="net">
          <th mat-header-cell *matHeaderCellDef class="num">Net</th>
          <td mat-cell *matCellDef="let r" class="num">{{ r.totals ? (r.totals.net | currency: 'USD') : '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let r"><app-status-chip [status]="r.status" /></td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns" class="row-link" (click)="open(row)" tabindex="0" (keydown.enter)="open(row)"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="no-data" [attr.colspan]="columns.length">No pay runs yet.</td>
        </tr>
      </table>
    </div>
  `,
})
export class PayRunListComponent {
  private readonly api = inject(PayRunService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  readonly columns = ['period', 'payDate', 'employees', 'gross', 'net', 'status'];
  readonly runs = signal<PayRun[]>([]);

  constructor() {
    this.api.list().subscribe((r) => this.runs.set(r));
  }

  open(run: PayRun): void {
    this.router.navigate(['/pay-runs', run.id]);
  }

  create(): void {
    this.dialog
      .open(CreatePayRunDialogComponent, { width: '420px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(({ period, payDate }) => this.api.create(period, payDate)),
      )
      .subscribe({
        next: (run) => {
          this.notify.success('Pay run created.');
          this.open(run);
        },
        error: (err) => this.notify.error(apiErrorMessage(err)),
      });
  }
}
