import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { forkJoin, startWith } from 'rxjs';

import { payrollCostByDepartment, totalsRow } from '../../core/payroll/department-report';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentService } from '../../core/services/department.service';
import { PayRunService } from '../../core/services/pay-run.service';
import { downloadCsv, toCsv } from '../../core/utils/csv';
import { PageHeaderComponent } from '../../shared/components/page-header.component';

@Component({
  selector: 'app-payroll-report',
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
  ],
  templateUrl: './payroll-report.component.html',
})
export class PayrollReportComponent {
  private readonly auth = inject(AuthService);
  private readonly payRuns = inject(PayRunService);

  private readonly data = toSignal(
    forkJoin({ runs: this.payRuns.list(), payslips: this.payRuns.allPayslips(), departments: inject(DepartmentService).list() }),
  );

  readonly form = inject(FormBuilder).nonNullable.group({
    from: ['2026-09'],
    to: ['2026-10'],
    paidOnly: [true],
  });
  private readonly params = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly invalidRange = computed(() => {
    const { from, to } = this.params();
    return !!from && !!to && from > to;
  });

  readonly includedRuns = computed(() => {
    const d = this.data();
    const { from, to, paidOnly } = this.params();
    if (!d || this.invalidRange()) return [];
    return d.runs.filter(
      (r) => (!from || r.period >= from) && (!to || r.period <= to) && (paidOnly ? r.status === 'Paid' : r.status !== 'Draft'),
    );
  });

  readonly rows = computed(() => {
    const d = this.data();
    if (!d) return [];
    const runIds = new Set(this.includedRuns().map((r) => r.id));
    const scope = this.auth.isManager() ? this.auth.user()?.departmentId : null;
    const deps = scope ? d.departments.filter((x) => x.id === scope) : d.departments;
    return payrollCostByDepartment(
      d.payslips.filter((p) => runIds.has(p.payRunId)),
      deps,
    );
  });

  readonly totals = computed(() => totalsRow(this.rows()));

  exportCsv(): void {
    const { from, to } = this.params();
    const csv = toCsv(this.rows(), [
      { header: 'Department', value: (r) => r.department },
      { header: 'Employees', value: (r) => r.employees },
      { header: 'Gross', value: (r) => r.gross.toFixed(2) },
      { header: 'Income tax', value: (r) => r.tax.toFixed(2) },
      { header: 'Social', value: (r) => r.social.toFixed(2) },
      { header: 'Pension', value: (r) => r.pension.toFixed(2) },
      { header: 'Other deductions', value: (r) => r.other.toFixed(2) },
      { header: 'Net', value: (r) => r.net.toFixed(2) },
    ]);
    downloadCsv(`payroll-cost-${from}-to-${to}.csv`, csv);
  }
}
