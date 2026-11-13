import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Observable, filter, forkJoin, switchMap } from 'rxjs';

import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { Department, PAY_RUN_FLOW, PayRun, Payslip } from '../../core/models';
import { NotificationService } from '../../core/services/notification.service';
import { PayRunService } from '../../core/services/pay-run.service';
import { DepartmentService } from '../../core/services/department.service';
import { downloadCsv, toCsv } from '../../core/utils/csv';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/components/confirm-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { DepartmentNamePipe } from '../../shared/pipes/department-name.pipe';
import { PeriodPipe } from '../../shared/pipes/period.pipe';

@Component({
  selector: 'app-pay-run-detail',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    PageHeaderComponent,
    DepartmentNamePipe,
    PeriodPipe,
  ],
  templateUrl: './pay-run-detail.component.html',
  styleUrl: './pay-run-detail.component.scss',
})
export class PayRunDetailComponent {
  private readonly api = inject(PayRunService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly id = input.required<string>();
  readonly run = signal<PayRun | null>(null);
  readonly lines = signal<Payslip[]>([]);
  readonly busy = signal(false);
  readonly departments = toSignal(inject(DepartmentService).list(), { initialValue: [] as Department[] });

  readonly flow = PAY_RUN_FLOW;
  readonly columns = ['employee', 'department', 'payType', 'hours', 'gross', 'tax', 'social', 'pension', 'other', 'net', 'view'];

  readonly stepIndex = computed(() => (this.run() ? this.flow.indexOf(this.run()!.status) : -1));
  readonly locked = computed(() => this.run()?.status === 'Paid');
  readonly canCalculate = computed(() => this.run()?.status === 'Draft' || this.run()?.status === 'Calculated');
  readonly canApprove = computed(() => this.run()?.status === 'Calculated' && this.lines().length > 0);
  readonly canMarkPaid = computed(() => this.run()?.status === 'Approved');

  constructor() {
    effect(() => this.load(Number(this.id())));
  }

  load(id: number): void {
    forkJoin({ run: this.api.get(id), lines: this.api.payslips(id) }).subscribe(({ run, lines }) => {
      this.run.set(run);
      this.lines.set(lines);
    });
  }

  otherTotal(p: Payslip): number {
    return p.otherDeductions.reduce((s, d) => s + d.amount, 0);
  }

  calculate(): void {
    const run = this.run()!;
    const recalculating = run.status === 'Calculated';
    this.confirmThen(
      {
        title: recalculating ? 'Recalculate pay run' : 'Calculate pay run',
        message: recalculating
          ? 'Existing payslip lines will be replaced with freshly calculated ones.'
          : `Calculate payslips for all active employees for ${run.period}?`,
        confirmText: 'Calculate',
      },
      () => this.api.calculate(run),
      'Pay run calculated.',
    );
  }

  approve(): void {
    this.confirmThen(
      { title: 'Approve pay run', message: 'Approve these payslips for payment?', confirmText: 'Approve' },
      () => this.api.approve(this.run()!),
      'Pay run approved.',
    );
  }

  reopen(): void {
    this.confirmThen(
      { title: 'Reopen pay run', message: 'Move this pay run back to Calculated so it can be recalculated?', confirmText: 'Reopen' },
      () => this.api.reopen(this.run()!),
      'Pay run reopened.',
    );
  }

  markPaid(): void {
    this.confirmThen(
      {
        title: 'Mark as paid',
        message: 'Once marked as paid the pay run is locked and cannot be changed. Continue?',
        confirmText: 'Mark as paid',
        danger: true,
      },
      () => this.api.markPaid(this.run()!),
      'Pay run marked as paid.',
    );
  }

  exportCsv(): void {
    const run = this.run();
    if (!run) return;
    const deps = this.departments();
    const csv = toCsv(this.lines(), [
      { header: 'Employee ID', value: (p) => p.employeeId },
      { header: 'Employee', value: (p) => p.employeeName },
      { header: 'Department', value: (p) => deps.find((d) => d.id === p.departmentId)?.name },
      { header: 'Pay type', value: (p) => p.payType },
      { header: 'Regular hours', value: (p) => p.regularHours },
      { header: 'Overtime hours', value: (p) => p.overtimeHours },
      { header: 'Gross', value: (p) => p.gross.toFixed(2) },
      { header: 'Income tax', value: (p) => p.tax.toFixed(2) },
      { header: 'Social', value: (p) => p.social.toFixed(2) },
      { header: 'Pension', value: (p) => p.pension.toFixed(2) },
      { header: 'Other deductions', value: (p) => this.otherTotal(p).toFixed(2) },
      { header: 'Net', value: (p) => p.net.toFixed(2) },
    ]);
    downloadCsv(`pay-run-${run.period}.csv`, csv);
  }

  private confirmThen(data: ConfirmDialogData, action: () => Observable<PayRun>, done: string): void {
    this.dialog
      .open(ConfirmDialogComponent, { data, width: '440px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busy.set(true);
          return action();
        }),
      )
      .subscribe({
        next: (run) => {
          this.busy.set(false);
          this.notify.success(done);
          this.load(run.id);
        },
        error: (err) => {
          this.busy.set(false);
          this.notify.error(apiErrorMessage(err));
        },
      });
  }
}
