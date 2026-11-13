import { Component, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { PayrollSettings } from '../../core/models';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';

type BracketForm = FormGroup<{ from: FormControl<number>; to: FormControl<number | null>; ratePct: FormControl<number> }>;

/** Brackets must start at 0, be contiguous and only the last one may be open-ended. */
function contiguousBrackets(control: AbstractControl): ValidationErrors | null {
  const rows = (control as FormArray<BracketForm>).getRawValue();
  if (!rows.length) return { brackets: 'At least one bracket is required.' };
  if (Number(rows[0].from) !== 0) return { brackets: 'The first bracket must start at 0.' };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const last = i === rows.length - 1;
    if (!last && (r.to === null || (r.to as unknown) === '')) return { brackets: 'Only the last bracket can be open-ended.' };
    if (r.to !== null && Number(r.to) <= Number(r.from)) return { brackets: `Bracket ${i + 1}: "to" must be greater than "from".` };
    if (!last && Number(rows[i + 1].from) !== Number(r.to)) return { brackets: `Bracket ${i + 2} must start where bracket ${i + 1} ends.` };
  }
  return null;
}

@Component({
  selector: 'app-tax-settings',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  templateUrl: './tax-settings.component.html',
})
export class TaxSettingsComponent implements OnInit {
  private readonly api = inject(SettingsService);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private current: PayrollSettings | null = null;

  readonly saving = signal(false);

  readonly form = this.fb.group({
    brackets: this.fb.array<BracketForm>([], contiguousBrackets),
    socialPct: [5, [Validators.required, Validators.min(0), Validators.max(100)]],
    pensionPct: [3, [Validators.required, Validators.min(0), Validators.max(100)]],
    overtimeMultiplier: [1.5, [Validators.required, Validators.min(1)]],
    weeklyHoursThreshold: [40, [Validators.required, Validators.min(1), Validators.max(168)]],
  });

  get brackets(): FormArray<BracketForm> {
    return this.form.controls.brackets;
  }

  ngOnInit(): void {
    this.api.get().subscribe((s) => this.patch(s));
  }

  addBracket(): void {
    const last = this.brackets.at(this.brackets.length - 1)?.getRawValue();
    this.brackets.push(this.bracket(last?.to ?? 0, null, 0));
  }

  removeBracket(i: number): void {
    this.brackets.removeAt(i);
  }

  reset(): void {
    if (this.current) this.patch(this.current);
  }

  save(): void {
    if (this.form.invalid || !this.current) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const updated: PayrollSettings = {
      ...this.current,
      taxBrackets: v.brackets.map((b) => ({
        from: Number(b.from),
        to: b.to === null || (b.to as unknown) === '' ? null : Number(b.to),
        rate: Number(b.ratePct) / 100,
      })),
      socialRate: Number(v.socialPct) / 100,
      pensionRate: Number(v.pensionPct) / 100,
      overtimeMultiplier: Number(v.overtimeMultiplier),
      weeklyHoursThreshold: Number(v.weeklyHoursThreshold),
    };
    this.saving.set(true);
    this.api.save(updated).subscribe({
      next: (s) => {
        this.saving.set(false);
        this.patch(s ?? updated);
        this.notify.success('Settings saved. New values apply to the next calculation.');
      },
      error: () => this.saving.set(false),
    });
  }

  private bracket(from: number, to: number | null, rate: number): BracketForm {
    return this.fb.group({
      from: this.fb.control(from, [Validators.required, Validators.min(0)]),
      to: new FormControl<number | null>(to, Validators.min(0)),
      ratePct: this.fb.control(Math.round(rate * 10000) / 100, [Validators.required, Validators.min(0), Validators.max(100)]),
    });
  }

  private patch(s: PayrollSettings): void {
    this.current = s;
    this.brackets.clear();
    s.taxBrackets.forEach((b) => this.brackets.push(this.bracket(b.from, b.to, b.rate)));
    this.form.patchValue({
      socialPct: Math.round(s.socialRate * 10000) / 100,
      pensionPct: Math.round(s.pensionRate * 10000) / 100,
      overtimeMultiplier: s.overtimeMultiplier,
      weeklyHoursThreshold: s.weeklyHoursThreshold,
    });
    this.form.markAsPristine();
  }
}
