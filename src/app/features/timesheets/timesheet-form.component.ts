import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { Observable, filter, map, of, switchMap } from 'rxjs';

import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { Employee, Timesheet, fullName } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { TimesheetService } from '../../core/services/timesheet.service';
import { WEEKDAY_LABELS, addDays, startOfWeek, today } from '../../core/utils/date.utils';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { ReasonDialogComponent } from '../../shared/components/reason-dialog.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { PayrollValidators } from '../../shared/validators/payroll-validators';
import { canDecide, canEdit } from './timesheet-permissions';

@Component({
  selector: 'app-timesheet-form',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    StatusChipComponent,
  ],
  templateUrl: './timesheet-form.component.html',
  styleUrl: './timesheet-form.component.scss',
})
export class TimesheetFormComponent implements OnInit, HasUnsavedChanges {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(TimesheetService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);

  readonly id = input<string>();

  readonly allEmployees = toSignal(inject(EmployeeService).list(), { initialValue: [] as Employee[] });
  readonly selectableEmployees = computed(() =>
    this.allEmployees()
      .filter((e) => e.status === 'Active')
      .sort((a, b) => fullName(a).localeCompare(fullName(b))),
  );

  readonly timesheet = signal<Timesheet | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly dayLabels = WEEKDAY_LABELS;
  private done = false;

  readonly form = this.fb.group({
    employeeId: [this.auth.user()?.employeeId ?? null, Validators.required],
    weekStart: [startOfWeek(today()), Validators.required],
    notes: ['', Validators.maxLength(500)],
    hours: this.fb.array(
      Array.from({ length: 7 }, (_, i) => new FormControl<number | null>(i < 5 ? 8 : 0, [Validators.required, PayrollValidators.hours])),
    ),
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  readonly total = computed(() => (this.formValue().hours ?? []).reduce<number>((s, h) => s + (Number(h) || 0), 0));
  readonly overtime = computed(() => Math.max(0, this.total() - 40));
  readonly dates = computed(() => {
    const ws = this.formValue().weekStart;
    return ws ? this.dayLabels.map((_, i) => addDays(ws, i)) : [];
  });

  readonly editable = computed(() => {
    const ts = this.timesheet();
    return ts ? canEdit(this.auth.user(), ts) : true;
  });

  readonly decidable = computed(() => {
    const ts = this.timesheet();
    return ts ? canDecide(this.auth.user(), ts, this.allEmployees().find((e) => e.id === ts.employeeId)) : false;
  });

  readonly employeeName = computed(() => {
    const id = this.timesheet()?.employeeId ?? this.formValue().employeeId;
    const e = this.allEmployees().find((x) => x.id === id);
    return e ? fullName(e) : '';
  });

  get hours(): FormArray<FormControl<number | null>> {
    return this.form.controls.hours;
  }

  ngOnInit(): void {
    if (!this.auth.isAdmin()) {
      this.form.controls.employeeId.disable();
    }
    // Snap any picked date to the Monday of its week.
    this.form.controls.weekStart.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v) => {
      if (v && startOfWeek(v) !== v) {
        this.form.controls.weekStart.setValue(startOfWeek(v), { emitEvent: true });
      }
    });

    const id = Number(this.id());
    if (id) {
      this.api.get(id).subscribe({
        next: (ts) => this.patch(ts),
        error: () => {
          this.notify.error('Timesheet not found.');
          this.router.navigate(['/timesheets']);
        },
      });
    }
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.done;
  }

  saveDraft(): void {
    this.persist(false);
  }

  submit(): void {
    this.persist(true);
  }

  approve(): void {
    const ts = this.timesheet();
    if (!ts) return;
    this.api.approve(ts).subscribe(() => this.finish('Timesheet approved.'));
  }

  reject(): void {
    const ts = this.timesheet();
    if (!ts) return;
    this.dialog
      .open(ReasonDialogComponent, { data: { title: 'Reject timesheet', label: 'Reason for rejection' }, width: '460px' })
      .afterClosed()
      .pipe(
        filter((r): r is string => !!r),
        switchMap((reason) => this.api.reject(ts, reason)),
      )
      .subscribe(() => this.finish('Timesheet rejected.'));
  }

  private persist(andSubmit: boolean): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Please fix the highlighted fields. Hours per day must be between 0 and 24.');
      return;
    }
    const v = this.form.getRawValue();
    const weekStart = v.weekStart!;
    const existing = this.timesheet();
    const payload: Omit<Timesheet, 'id'> & { id?: number } = {
      ...(existing ?? {}),
      id: existing?.id,
      employeeId: Number(v.employeeId),
      weekStart,
      entries: v.hours.map((h, i) => ({ date: addDays(weekStart, i), hours: Number(h) })),
      notes: v.notes ?? '',
      status: existing?.status === 'Rejected' ? 'Draft' : (existing?.status ?? 'Draft'),
    };

    this.saving.set(true);
    this.checkDuplicate(payload)
      .pipe(
        switchMap(() => this.api.save(payload)),
        map((saved) => saved ?? ({ ...payload, id: payload.id } as Timesheet)),
        switchMap((saved) => (andSubmit ? this.api.submit(saved) : of(saved))),
      )
      .subscribe({
        next: () => this.finish(andSubmit ? 'Timesheet submitted for approval.' : 'Draft saved.'),
        error: (err) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(err));
        },
      });
  }

  private checkDuplicate(ts: Omit<Timesheet, 'id'> & { id?: number }): Observable<void> {
    return this.api.list().pipe(
      map((all) => {
        if (all.some((t) => t.employeeId === ts.employeeId && t.weekStart === ts.weekStart && t.id !== ts.id)) {
          throw new Error('A timesheet for this employee and week already exists.');
        }
      }),
    );
  }

  private finish(message: string): void {
    this.done = true;
    this.saving.set(false);
    this.notify.success(message);
    this.router.navigate(['/timesheets']);
  }

  private patch(ts: Timesheet): void {
    this.timesheet.set(ts);
    this.form.patchValue(
      {
        employeeId: ts.employeeId,
        weekStart: ts.weekStart,
        notes: ts.notes ?? '',
        hours: ts.entries.map((e) => e.hours),
      },
      { emitEvent: true },
    );
    this.form.controls.employeeId.disable();
    if (!canEdit(this.auth.user(), ts)) {
      this.form.disable();
    }
    this.form.markAsPristine();
  }
}
