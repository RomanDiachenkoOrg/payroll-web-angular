import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { Employee } from '../../core/models';
import { RaiseRequest } from '../../core/services/employee.service';
import { today } from '../../core/utils/date.utils';
import { PayrollValidators } from '../../shared/validators/payroll-validators';

@Component({
  selector: 'app-raise-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, CurrencyPipe],
  template: `
    <h2 mat-dialog-title>Salary change – {{ employee.firstName }} {{ employee.lastName }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>
        <p class="muted">
          Current: {{ current | currency: 'USD' }} {{ employee.payType === 'Salaried' ? 'per year' : 'per hour' }}
        </p>
        <mat-form-field class="full-width">
          <mat-label>Effective date</mat-label>
          <input matInput id="raise-date" type="date" formControlName="effectiveDate" />
          @if (form.controls.effectiveDate.hasError('required')) {
            <mat-error>Effective date is required.</mat-error>
          }
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>{{ employee.payType === 'Salaried' ? 'New annual salary' : 'New hourly rate' }} (USD)</mat-label>
          <input matInput id="raise-amount" type="number" min="0" formControlName="amount" />
          @if (form.controls.amount.hasError('required')) {
            <mat-error>Amount is required.</mat-error>
          } @else if (form.controls.amount.hasError('positive')) {
            <mat-error>Amount must be greater than 0.</mat-error>
          }
          @if (changePct() !== null) {
            <mat-hint>{{ changePct() }}% vs current</mat-hint>
          }
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>Reason</mat-label>
          <input matInput id="raise-reason" formControlName="reason" />
          @if (form.controls.reason.hasError('required')) {
            <mat-error>Reason is required.</mat-error>
          }
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit">Save</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class RaiseDialogComponent {
  readonly employee = inject<Employee>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<RaiseDialogComponent, RaiseRequest>);
  readonly current = (this.employee.payType === 'Salaried' ? this.employee.annualSalary : this.employee.hourlyRate) ?? 0;

  readonly form = inject(FormBuilder).nonNullable.group({
    effectiveDate: [today(), Validators.required],
    amount: [null as unknown as number, [Validators.required, PayrollValidators.positive]],
    reason: ['Annual review', Validators.required],
  });

  changePct(): string | null {
    const v = Number(this.form.controls.amount.value);
    if (!v || !this.current) return null;
    return (((v - this.current) / this.current) * 100).toFixed(1);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.ref.close({ effectiveDate: v.effectiveDate, amount: Number(v.amount), reason: v.reason.trim() });
  }
}
