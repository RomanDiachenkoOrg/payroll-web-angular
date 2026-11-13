import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { defaultPayDate, periodOf, today } from '../../core/utils/date.utils';

export interface CreatePayRunResult {
  period: string;
  payDate: string;
}

function payDateInPeriod(group: AbstractControl): ValidationErrors | null {
  const { period, payDate } = group.value as { period: string; payDate: string };
  if (!period || !payDate) return null;
  return payDate < `${period}-01` ? { payDateBeforePeriod: true } : null;
}

@Component({
  selector: 'app-create-pay-run-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>New pay run</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>
        <mat-form-field class="full-width">
          <mat-label>Pay period</mat-label>
          <input matInput id="period" type="month" formControlName="period" />
          @if (form.controls.period.hasError('required')) {
            <mat-error>Period is required.</mat-error>
          }
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>Pay date</mat-label>
          <input matInput id="payDate" type="date" formControlName="payDate" />
          @if (form.controls.payDate.hasError('required')) {
            <mat-error>Pay date is required.</mat-error>
          }
        </mat-form-field>
        @if (form.hasError('payDateBeforePeriod')) {
          <p class="danger-text" role="alert">Pay date cannot be before the start of the period.</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" data-testid="create-pay-run">Create</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CreatePayRunDialogComponent {
  private readonly ref = inject(MatDialogRef<CreatePayRunDialogComponent, CreatePayRunResult>);

  readonly form = inject(FormBuilder).nonNullable.group(
    {
      period: [periodOf(today()), Validators.required],
      payDate: [defaultPayDate(periodOf(today())), Validators.required],
    },
    { validators: payDateInPeriod },
  );

  constructor() {
    this.form.controls.period.valueChanges.pipe(takeUntilDestroyed()).subscribe((p) => {
      if (p) this.form.controls.payDate.setValue(defaultPayDate(p));
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.ref.close(this.form.getRawValue());
  }
}
