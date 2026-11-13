import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { filter, forkJoin, switchMap } from 'rxjs';

import { DeductionType, Department, Employee, Payslip, SalaryHistory } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentService } from '../../core/services/department.service';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { PayRunService } from '../../core/services/pay-run.service';
import { SettingsService } from '../../core/services/settings.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { DepartmentNamePipe } from '../../shared/pipes/department-name.pipe';
import { PeriodPipe } from '../../shared/pipes/period.pipe';
import { RaiseDialogComponent } from './raise-dialog.component';

/**
 * Employee profile. Used for /employees/:id (admins, managers) and /profile (own record).
 */
@Component({
  selector: 'app-employee-detail',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTabsModule,
    PageHeaderComponent,
    StatusChipComponent,
    DepartmentNamePipe,
    PeriodPipe,
  ],
  templateUrl: './employee-detail.component.html',
  styleUrl: './employee-detail.component.scss',
})
export class EmployeeDetailComponent {
  private readonly api = inject(EmployeeService);
  private readonly payRuns = inject(PayRunService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly id = input<string>();

  readonly employee = signal<Employee | null>(null);
  readonly history = signal<SalaryHistory[]>([]);
  readonly payslips = signal<Payslip[]>([]);
  readonly departments = toSignal(inject(DepartmentService).list(), { initialValue: [] as Department[] });
  readonly deductionTypes = toSignal(inject(SettingsService).deductionTypes(), { initialValue: [] as DeductionType[] });

  readonly employeeId = computed(() => (this.id() ? Number(this.id()) : (this.auth.user()?.employeeId ?? null)));
  readonly isOwnProfile = computed(() => this.employeeId() === this.auth.user()?.employeeId);
  readonly canSeePay = computed(() => this.auth.isAdmin() || this.isOwnProfile());

  readonly historyColumns = ['effectiveDate', 'amount', 'reason'];
  readonly payslipColumns = ['period', 'payDate', 'gross', 'net', 'view'];

  constructor() {
    effect(() => {
      const id = this.employeeId();
      if (id) this.load(id);
    });
  }

  load(id: number): void {
    forkJoin({
      employee: this.api.get(id),
      history: this.api.salaryHistory(id),
      payslips: this.payRuns.payslipsForEmployee(id),
    }).subscribe({
      next: ({ employee, history, payslips }) => {
        this.employee.set(employee);
        this.history.set(history);
        this.payslips.set(payslips);
      },
      error: () => {
        this.notify.error('Employee not found.');
        this.router.navigate(['/dashboard']);
      },
    });
  }

  deductionName(id: number): string {
    return this.deductionTypes().find((t) => t.id === id)?.name ?? 'Other';
  }

  addRaise(): void {
    const e = this.employee();
    if (!e) return;
    this.dialog
      .open(RaiseDialogComponent, { data: e, width: '460px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap((raise) => this.api.addRaise(e, raise)),
      )
      .subscribe(() => {
        this.notify.success('Salary change recorded.');
        this.load(e.id);
      });
  }
}
