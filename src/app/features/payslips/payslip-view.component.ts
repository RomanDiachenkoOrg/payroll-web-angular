import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { Location } from '@angular/common';

import { Department, Payslip } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentService } from '../../core/services/department.service';
import { NotificationService } from '../../core/services/notification.service';
import { PayRunService } from '../../core/services/pay-run.service';
import { downloadCsv, toCsv } from '../../core/utils/csv';
import { DepartmentNamePipe } from '../../shared/pipes/department-name.pipe';
import { PeriodPipe } from '../../shared/pipes/period.pipe';

interface BreakdownLine {
  label: string;
  amount: number;
}

@Component({
  selector: 'app-payslip-view',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, MatButtonModule, MatIconModule, DepartmentNamePipe, PeriodPipe],
  templateUrl: './payslip-view.component.html',
  styleUrl: './payslip-view.component.scss',
})
export class PayslipViewComponent {
  private readonly api = inject(PayRunService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly location = inject(Location);

  readonly id = input.required<string>();
  readonly payslip = signal<Payslip | null>(null);
  readonly departments = toSignal(inject(DepartmentService).list(), { initialValue: [] as Department[] });

  readonly deductions = computed<BreakdownLine[]>(() => {
    const p = this.payslip();
    if (!p) return [];
    return [
      { label: 'Income tax', amount: p.tax },
      { label: 'Social contribution (5%)', amount: p.social },
      ...(p.pension ? [{ label: 'Pension (3%)', amount: p.pension }] : []),
      ...p.otherDeductions.map((d) => ({ label: d.name, amount: d.amount })),
    ];
  });

  readonly totalDeductions = computed(() => this.deductions().reduce((s, d) => s + d.amount, 0));

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.api.payslip(id).subscribe({
        next: (p) => {
          const user = this.auth.user();
          if (!this.auth.isAdmin() && p.employeeId !== user?.employeeId) {
            this.router.navigate(['/forbidden']);
            return;
          }
          this.payslip.set(p);
        },
        error: () => {
          this.notify.error('Payslip not found.');
          this.router.navigate(['/dashboard']);
        },
      });
    });
  }

  back(): void {
    this.location.back();
  }

  print(): void {
    window.print();
  }

  exportCsv(): void {
    const p = this.payslip();
    if (!p) return;
    const rows: BreakdownLine[] = [{ label: 'Gross pay', amount: p.gross }, ...this.deductions(), { label: 'Net pay', amount: p.net }];
    const csv = toCsv(rows, [
      { header: 'Item', value: (r) => r.label },
      { header: 'Amount (USD)', value: (r) => r.amount.toFixed(2) },
    ]);
    const name = p.employeeName.toLowerCase().replace(/[^a-z]+/g, '-');
    downloadCsv(`payslip-${p.period}-${name}.csv`, csv);
  }
}
