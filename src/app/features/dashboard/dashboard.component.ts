import { CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { PayRun } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentService } from '../../core/services/department.service';
import { EmployeeService } from '../../core/services/employee.service';
import { PayRunService } from '../../core/services/pay-run.service';
import { TimesheetService } from '../../core/services/timesheet.service';
import { defaultPayDate, periodOf, today } from '../../core/utils/date.utils';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { PeriodPipe } from '../../shared/pipes/period.pipe';

interface DeptBar {
  name: string;
  gross: number;
  pct: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    CurrencyPipe,
    DatePipe,
    PercentPipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    StatusChipComponent,
    PeriodPipe,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  readonly auth = inject(AuthService);

  private readonly data = toSignal(
    forkJoin({
      employees: inject(EmployeeService).list(),
      timesheets: inject(TimesheetService).list(),
      runs: inject(PayRunService).list(),
      payslips: inject(PayRunService).allPayslips(),
      departments: inject(DepartmentService).list(),
    }),
  );

  readonly loaded = computed(() => this.data() !== undefined);
  readonly isEmployee = computed(() => this.auth.role() === 'Employee');

  /** Department scope for managers; null = whole company. */
  private readonly scopeDept = computed(() => (this.auth.isManager() ? (this.auth.user()?.departmentId ?? null) : null));

  readonly scopeLabel = computed(() => {
    const scope = this.scopeDept();
    return scope === null ? 'Company-wide' : (this.data()?.departments.find((d) => d.id === scope)?.name ?? '');
  });

  readonly headcount = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const scope = this.scopeDept();
    return d.employees.filter((e) => e.status === 'Active' && (scope === null || e.departmentId === scope)).length;
  });

  readonly hourlyShare = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const active = d.employees.filter((e) => e.status === 'Active');
    return active.length ? active.filter((e) => e.payType === 'Hourly').length / active.length : 0;
  });

  readonly pendingTimesheets = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const scope = this.scopeDept();
    const me = this.auth.user()?.employeeId;
    return d.timesheets.filter((t) => {
      if (this.isEmployee()) return t.employeeId === me && (t.status === 'Draft' || t.status === 'Submitted');
      if (t.status !== 'Submitted') return false;
      return scope === null || d.employees.find((e) => e.id === t.employeeId)?.departmentId === scope;
    }).length;
  });

  readonly lastPayroll = computed<PayRun | undefined>(() => this.data()?.runs.find((r) => r.status === 'Paid'));

  readonly nextPayDate = computed(() => {
    const d = this.data();
    if (!d) return null;
    const upcoming = d.runs
      .filter((r) => r.status !== 'Paid' && r.payDate >= today())
      .sort((a, b) => a.payDate.localeCompare(b.payDate))[0];
    return upcoming?.payDate ?? defaultPayDate(periodOf(today()));
  });

  readonly myPayslips = computed(() => {
    const me = this.auth.user()?.employeeId;
    return (this.data()?.payslips ?? []).filter((p) => p.employeeId === me).sort((a, b) => b.period.localeCompare(a.period));
  });

  readonly deptBars = computed<DeptBar[]>(() => {
    const d = this.data();
    const run = this.lastPayroll();
    if (!d || !run) return [];
    const lines = d.payslips.filter((p) => p.payRunId === run.id);
    const bars = d.departments.map((dep) => ({
      name: dep.name,
      gross: lines.filter((l) => l.departmentId === dep.id).reduce((s, l) => s + l.gross, 0),
      pct: 0,
    }));
    const max = Math.max(1, ...bars.map((b) => b.gross));
    return bars.map((b) => ({ ...b, pct: Math.round((b.gross / max) * 100) })).sort((a, b) => b.gross - a.gross);
  });

  readonly recentRuns = computed(() => (this.data()?.runs ?? []).slice(0, 3));
}
