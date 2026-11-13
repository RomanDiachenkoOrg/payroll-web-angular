import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { DeductionType, Department, Employee, PayType } from '../../core/models';
import { DepartmentService } from '../../core/services/department.service';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';
import { today } from '../../core/utils/date.utils';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PayrollValidators } from '../../shared/validators/payroll-validators';

type DeductionForm = FormGroup<{ deductionTypeId: FormControl<number | null>; amount: FormControl<number | null> }>;

@Component({
  selector: 'app-employee-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatRadioModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
  ],
  templateUrl: './employee-form.component.html',
})
export class EmployeeFormComponent implements OnInit, HasUnsavedChanges {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(EmployeeService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  /** Route param; undefined when creating. */
  readonly id = input<string>();
  readonly isEdit = computed(() => !!this.id());

  readonly departments = toSignal(inject(DepartmentService).list(), { initialValue: [] as Department[] });
  readonly deductionTypes = toSignal(inject(SettingsService).deductionTypes(), { initialValue: [] as DeductionType[] });

  readonly saving = signal(false);
  readonly serverError = signal<string | null>(null);
  readonly maxDate = today();
  private original: Employee | null = null;
  private saved = false;

  readonly form = this.fb.group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', { validators: [Validators.required, PayrollValidators.email], asyncValidators: [], updateOn: 'blur' as const }],
    phone: [''],
    departmentId: [null as number | null, Validators.required],
    position: ['', Validators.required],
    payType: ['Salaried' as PayType, Validators.required],
    annualSalary: [null as number | null, [PayrollValidators.requiredWhen((g) => g.value.payType === 'Salaried'), PayrollValidators.positive]],
    hourlyRate: [null as number | null, [PayrollValidators.requiredWhen((g) => g.value.payType === 'Hourly'), PayrollValidators.positive]],
    hireDate: [today(), [Validators.required, PayrollValidators.notInFuture]],
    pensionOptIn: [false],
    deductions: this.fb.array<DeductionForm>([]),
  });

  get deductions(): FormArray<DeductionForm> {
    return this.form.controls.deductions;
  }

  ngOnInit(): void {
    this.form.controls.email.addAsyncValidators(
      PayrollValidators.unique((value) => this.api.isEmailTaken(value, this.original?.id ?? null), 0),
    );
    this.form.controls.payType.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.form.controls.annualSalary.updateValueAndValidity();
      this.form.controls.hourlyRate.updateValueAndValidity();
    });

    const id = Number(this.id());
    if (id) {
      this.api.get(id).subscribe({
        next: (e) => this.patch(e),
        error: () => {
          this.notify.error('Employee not found.');
          this.router.navigate(['/employees']);
        },
      });
    }
  }

  deductionGroup(deductionTypeId: number | null = null, amount: number | null = null): DeductionForm {
    return new FormGroup({
      deductionTypeId: new FormControl<number | null>(deductionTypeId, Validators.required),
      amount: new FormControl<number | null>(amount, [Validators.required, PayrollValidators.positive]),
    });
  }

  addDeduction(): void {
    this.deductions.push(this.deductionGroup());
    this.form.markAsDirty();
  }

  onDeductionTypeChange(index: number, typeId: number): void {
    const def = this.deductionTypes().find((t) => t.id === typeId);
    const amount = this.deductions.at(index).get('amount');
    if (def && !amount?.value) {
      amount?.setValue(def.defaultAmount);
    }
  }

  removeDeduction(i: number): void {
    this.deductions.removeAt(i);
    this.form.markAsDirty();
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saved;
  }

  save(): void {
    this.serverError.set(null);
    if (this.form.invalid || this.form.pending) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: Omit<Employee, 'id'> = {
      firstName: v.firstName!.trim(),
      lastName: v.lastName!.trim(),
      email: v.email!.trim(),
      phone: v.phone ?? '',
      departmentId: v.departmentId!,
      position: v.position!.trim(),
      payType: v.payType!,
      annualSalary: v.payType === 'Salaried' ? Number(v.annualSalary) : null,
      hourlyRate: v.payType === 'Hourly' ? Number(v.hourlyRate) : null,
      hireDate: v.hireDate!,
      pensionOptIn: !!v.pensionOptIn,
      deductions: v.deductions.map((d) => ({ deductionTypeId: Number(d.deductionTypeId), amount: Number(d.amount) })),
      status: this.original?.status ?? 'Active',
      terminationDate: this.original?.terminationDate ?? null,
    };

    this.saving.set(true);
    const request = this.original ? this.api.update({ ...payload, id: this.original.id }) : this.api.create(payload);
    request.subscribe({
      next: (e) => {
        this.saved = true;
        this.saving.set(false);
        this.notify.success(this.original ? 'Employee updated.' : 'Employee created.');
        this.router.navigate(['/employees', e?.id ?? this.original?.id]);
      },
      error: (err) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err));
      },
    });
  }

  private patch(e: Employee): void {
    this.original = e;
    this.form.patchValue({
      firstName: e.firstName,
      lastName: e.lastName,
      email: e.email,
      phone: e.phone ?? '',
      departmentId: e.departmentId,
      position: e.position,
      payType: e.payType,
      annualSalary: e.annualSalary ?? null,
      hourlyRate: e.hourlyRate ?? null,
      hireDate: e.hireDate,
      pensionOptIn: e.pensionOptIn,
    });
    this.deductions.clear();
    for (const d of e.deductions ?? []) {
      this.deductions.push(this.deductionGroup(d.deductionTypeId, d.amount));
    }
    this.form.markAsPristine();
  }
}
