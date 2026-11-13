import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  DeductionType,
  Employee,
  PayRun,
  PayRunStatus,
  PayRunTotals,
  PayrollSettings,
  Payslip,
  Timesheet,
  fullName,
} from '../models';
import { calculatePay, roundMoney, summarizeHours } from '../payroll/payroll-calculator';
import { lastDayOfPeriod, periodOf } from '../utils/date.utils';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { SettingsService } from './settings.service';

export class PayRunStateError extends Error {}

/** Timesheets that count towards pay. */
const isPayable = (t: Timesheet) => t.status !== 'Draft' && t.status !== 'Rejected';

@Injectable({ providedIn: 'root' })
export class PayRunService {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditService);
  private readonly auth = inject(AuthService);
  private readonly settings = inject(SettingsService);
  private readonly api = environment.apiUrl;

  list(): Observable<PayRun[]> {
    return this.http.get<PayRun[]>(`${this.api}/payRuns`).pipe(map((runs) => [...runs].sort((a, b) => b.period.localeCompare(a.period))));
  }

  get(id: number): Observable<PayRun> {
    return this.http.get<PayRun>(`${this.api}/payRuns/${id}`);
  }

  create(period: string, payDate: string): Observable<PayRun> {
    return this.list().pipe(
      switchMap((runs) => {
        if (runs.some((r) => r.period === period)) {
          return throwError(() => new PayRunStateError(`A pay run for ${period} already exists.`));
        }
        const run: Omit<PayRun, 'id'> = {
          period,
          payDate,
          status: 'Draft',
          createdAt: new Date().toISOString(),
          createdBy: this.auth.user()?.email ?? 'system',
          totals: null,
        };
        return this.http.post<PayRun>(`${this.api}/payRuns`, run);
      }),
      tap((r) => this.audit.record('Create', 'PayRun', r.id, `Pay run ${r.period} created`).subscribe()),
    );
  }

  allPayslips(): Observable<Payslip[]> {
    return this.http.get<Payslip[]>(`${this.api}/payslips`);
  }

  payslips(payRunId: number): Observable<Payslip[]> {
    return this.http
      .get<Payslip[]>(`${this.api}/payslips`)
      .pipe(map((rows) => rows.filter((p) => p.payRunId === payRunId).sort((a, b) => a.employeeName.localeCompare(b.employeeName))));
  }

  payslipsForEmployee(employeeId: number): Observable<Payslip[]> {
    return this.http
      .get<Payslip[]>(`${this.api}/payslips`)
      .pipe(map((rows) => rows.filter((p) => p.employeeId === employeeId).sort((a, b) => b.period.localeCompare(a.period))));
  }

  payslip(id: number): Observable<Payslip> {
    return this.http.get<Payslip>(`${this.api}/payslips/${id}`);
  }

  /** (Re)calculates all payslips of a Draft or Calculated pay run. */
  calculate(run: PayRun): Observable<PayRun> {
    if (run.status !== 'Draft' && run.status !== 'Calculated') {
      return throwError(() => new PayRunStateError(`Pay run is ${run.status} and can no longer be recalculated.`));
    }
    return forkJoin({
      employees: this.http.get<Employee[]>(`${this.api}/employees`),
      timesheets: this.http.get<Timesheet[]>(`${this.api}/timesheets`),
      settings: this.settings.get(),
      deductionTypes: this.settings.deductionTypes(),
      existing: this.payslips(run.id),
    }).pipe(
      switchMap(({ employees, timesheets, settings, deductionTypes, existing }) => {
        const lines = this.buildPayslips(run, employees, timesheets, settings, deductionTypes);
        const deletes = existing.map((p) => this.http.delete(`${this.api}/payslips/${p.id}`));
        return (deletes.length ? forkJoin(deletes) : of([])).pipe(
          switchMap(() => (lines.length ? forkJoin(lines.map((l) => this.http.post<Payslip>(`${this.api}/payslips`, l))) : of([]))),
          map((created) => created as Payslip[]),
        );
      }),
      switchMap((payslips) =>
        this.update({ ...run, status: 'Calculated', calculatedAt: new Date().toISOString(), totals: this.totals(payslips) }),
      ),
      tap((r) => this.audit.record('Calculate', 'PayRun', r.id, `Pay run ${r.period} calculated`).subscribe()),
    );
  }

  approve(run: PayRun): Observable<PayRun> {
    return this.transition(run, 'Calculated', 'Approved', 'Approve', {
      approvedAt: new Date().toISOString(),
      approvedBy: this.auth.user()?.email ?? null,
    });
  }

  markPaid(run: PayRun): Observable<PayRun> {
    return this.transition(run, 'Approved', 'Paid', 'MarkPaid', { paidAt: new Date().toISOString() });
  }

  /** Sends an approved run back for recalculation. */
  reopen(run: PayRun): Observable<PayRun> {
    return this.transition(run, 'Approved', 'Calculated', 'Reopen', { approvedAt: null, approvedBy: null });
  }

  private transition(run: PayRun, from: PayRunStatus, to: PayRunStatus, action: string, patch: Partial<PayRun>): Observable<PayRun> {
    if (run.status !== from) {
      return throwError(() => new PayRunStateError(`Pay run must be ${from} (currently ${run.status}).`));
    }
    return this.update({ ...run, ...patch, status: to }).pipe(
      tap((r) => this.audit.record(action, 'PayRun', r.id, `Pay run ${r.period} ${to.toLowerCase()}`).subscribe()),
    );
  }

  private update(run: PayRun): Observable<PayRun> {
    return this.http.put<PayRun>(`${this.api}/payRuns/${run.id}`, run).pipe(map((r) => r ?? run));
  }

  buildPayslips(
    run: PayRun,
    employees: Employee[],
    timesheets: Timesheet[],
    settings: PayrollSettings,
    deductionTypes: DeductionType[],
  ): Omit<Payslip, 'id'>[] {
    const periodEnd = lastDayOfPeriod(run.period);
    return employees
      .filter((e) => e.status === 'Active' && e.hireDate <= periodEnd)
      .map((e) => {
        const sheets = timesheets.filter((t) => t.employeeId === e.id && isPayable(t) && periodOf(t.weekStart) === run.period);
        const calc = calculatePay(e, summarizeHours(sheets, settings.weeklyHoursThreshold), settings, deductionTypes);
        return {
          payRunId: run.id,
          period: run.period,
          payDate: run.payDate,
          employeeId: e.id,
          employeeName: fullName(e),
          departmentId: e.departmentId,
          payType: e.payType,
          annualSalary: e.annualSalary ?? null,
          hourlyRate: e.hourlyRate ?? null,
          ...calc,
        };
      })
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  }

  totals(payslips: Pick<Payslip, 'gross' | 'tax' | 'social' | 'pension' | 'net' | 'otherDeductions'>[]): PayRunTotals {
    const sum = (f: (p: (typeof payslips)[number]) => number) => roundMoney(payslips.reduce((s, p) => s + f(p), 0));
    return {
      employees: payslips.length,
      gross: sum((p) => p.gross),
      tax: sum((p) => p.tax),
      social: sum((p) => p.social),
      pension: sum((p) => p.pension),
      other: sum((p) => p.otherDeductions.reduce((s, d) => s + d.amount, 0)),
      net: sum((p) => p.net),
    };
  }
}
