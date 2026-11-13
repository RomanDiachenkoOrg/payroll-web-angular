import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface ReasonDialogData {
  title: string;
  label?: string;
}

/** Asks the user for a mandatory free-text reason (e.g. rejecting a timesheet). */
@Component({
  selector: 'app-reason-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="full-width">
        <mat-label>{{ data.label ?? 'Reason' }}</mat-label>
        <textarea matInput id="reason" [formControl]="reason" rows="3" maxlength="300"></textarea>
        @if (reason.hasError('required')) {
          <mat-error>A reason is required.</mat-error>
        }
        @if (reason.hasError('minlength')) {
          <mat-error>Please give a bit more detail (at least 5 characters).</mat-error>
        }
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button class="danger-button" (click)="confirm()">Reject</button>
    </mat-dialog-actions>
  `,
})
export class ReasonDialogComponent {
  readonly data = inject<ReasonDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ReasonDialogComponent, string>);
  readonly reason = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(5)] });

  confirm(): void {
    this.reason.markAsTouched();
    if (this.reason.valid) {
      this.ref.close(this.reason.value.trim());
    }
  }
}
