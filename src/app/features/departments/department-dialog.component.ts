import { Component, inject } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { Department } from '../../core/models';

export interface DepartmentDialogData {
  department: Department | null;
  existing: Department[];
}

@Component({
  selector: 'app-department-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ data.department ? 'Edit department' : 'New department' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content class="dialog-fields">
        <mat-form-field>
          <mat-label>Name</mat-label>
          <input matInput id="dept-name" formControlName="name" />
          @if (form.controls.name.hasError('required')) {
            <mat-error>Name is required.</mat-error>
          } @else if (form.controls.name.hasError('duplicate')) {
            <mat-error>A department with this name already exists.</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Code</mat-label>
          <input matInput id="dept-code" formControlName="code" maxlength="5" />
          <mat-hint>2–5 uppercase letters</mat-hint>
          @if (form.controls.code.hasError('required')) {
            <mat-error>Code is required.</mat-error>
          } @else if (form.controls.code.hasError('pattern')) {
            <mat-error>Use 2–5 uppercase letters.</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Cost center</mat-label>
          <input matInput id="dept-cc" formControlName="costCenter" />
          @if (form.controls.costCenter.hasError('required')) {
            <mat-error>Cost center is required.</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Description</mat-label>
          <textarea matInput id="dept-desc" rows="2" formControlName="description"></textarea>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit">Save</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .dialog-fields {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 320px;
    }
  `,
})
export class DepartmentDialogComponent {
  readonly data = inject<DepartmentDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<DepartmentDialogComponent, Omit<Department, 'id'>>);

  readonly form = inject(FormBuilder).nonNullable.group({
    name: [this.data.department?.name ?? '', [Validators.required, (c: AbstractControl) => this.uniqueName(c)]],
    code: [this.data.department?.code ?? '', [Validators.required, Validators.pattern(/^[A-Z]{2,5}$/)]],
    costCenter: [this.data.department?.costCenter ?? '', Validators.required],
    description: [this.data.department?.description ?? ''],
  });

  private uniqueName(c: AbstractControl): ValidationErrors | null {
    const name = String(c.value ?? '').trim().toLowerCase();
    const clash = this.data.existing.some((d) => d.name.toLowerCase() === name && d.id !== this.data.department?.id);
    return clash ? { duplicate: true } : null;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.ref.close({ ...v, name: v.name.trim() });
  }
}
