import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { filter, forkJoin, switchMap } from 'rxjs';

import { Employee, TIMESHEET_STATUSES, Timesheet, TimesheetStatus, fullName, totalHours } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { TimesheetService } from '../../core/services/timesheet.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { ReasonDialogComponent } from '../../shared/components/reason-dialog.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { canDecide, canEdit, isVisibleTo } from './timesheet-permissions';

interface Row {
  ts: Timesheet;
  employee?: Employee;
  name: string;
  hours: number;
}

@Component({
  selector: 'app-timesheet-list',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatTableModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatTooltipModule,
    PageHeaderComponent,
    StatusChipComponent,
  ],
  templateUrl: './timesheet-list.component.html',
})
export class TimesheetListComponent {
  private readonly api = inject(TimesheetService);
  private readonly employeesApi = inject(EmployeeService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly statuses = TIMESHEET_STATUSES;
  readonly columns = ['employee', 'week', 'hours', 'status', 'submittedAt', 'actions'];

  readonly timesheets = signal<Timesheet[]>([]);
  readonly employees = signal<Employee[]>([]);
  readonly status = signal<TimesheetStatus | 'All'>(this.auth.role() === 'Employee' ? 'All' : 'Submitted');

  readonly rows = computed<Row[]>(() => {
    const user = this.auth.user();
    const emps = this.employees();
    return this.timesheets()
      .map((ts) => {
        const employee = emps.find((e) => e.id === ts.employeeId);
        return { ts, employee, name: employee ? fullName(employee) : `#${ts.employeeId}`, hours: totalHours(ts) };
      })
      .filter((r) => isVisibleTo(user, r.ts, r.employee));
  });

  readonly filtered = computed(() => {
    const s = this.status();
    return s === 'All' ? this.rows() : this.rows().filter((r) => r.ts.status === s);
  });

  readonly counts = computed(() => {
    const c: Record<string, number> = { All: this.rows().length };
    for (const s of this.statuses) c[s] = this.rows().filter((r) => r.ts.status === s).length;
    return c;
  });

  constructor() {
    this.load();
  }

  load(): void {
    forkJoin({ ts: this.api.list(), emps: this.employeesApi.list() }).subscribe(({ ts, emps }) => {
      this.timesheets.set(ts);
      this.employees.set(emps);
    });
  }

  canDecide(r: Row): boolean {
    return canDecide(this.auth.user(), r.ts, r.employee);
  }

  canEdit(r: Row): boolean {
    return canEdit(this.auth.user(), r.ts);
  }

  open(r: Row): void {
    this.router.navigate(['/timesheets', r.ts.id]);
  }

  approve(r: Row): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { title: 'Approve timesheet', message: `Approve ${r.hours} h for ${r.name}, week of ${r.ts.weekStart}?`, confirmText: 'Approve' },
        width: '420px',
      })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.approve(r.ts)),
      )
      .subscribe(() => {
        this.notify.success('Timesheet approved.');
        this.load();
      });
  }

  reject(r: Row): void {
    this.dialog
      .open(ReasonDialogComponent, { data: { title: `Reject timesheet – ${r.name}`, label: 'Reason for rejection' }, width: '460px' })
      .afterClosed()
      .pipe(
        filter((reason): reason is string => !!reason),
        switchMap((reason) => this.api.reject(r.ts, reason)),
      )
      .subscribe(() => {
        this.notify.success('Timesheet rejected.');
        this.load();
      });
  }
}
