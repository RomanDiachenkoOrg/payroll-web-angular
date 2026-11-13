import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Observable, map, of, switchMap, timer } from 'rxjs';

import { today } from '../../core/utils/date.utils';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export class PayrollValidators {
  /** Stricter than Validators.email: requires a dot-separated domain. */
  static email(control: AbstractControl): ValidationErrors | null {
    const v = control.value as string | null;
    if (!v) return null;
    return EMAIL_RE.test(v.trim()) ? null : { email: true };
  }

  /** Value must be a number strictly greater than zero. */
  static positive(control: AbstractControl): ValidationErrors | null {
    const v = control.value;
    if (v === null || v === undefined || v === '') return null;
    return Number(v) > 0 ? null : { positive: true };
  }

  /** ISO date (YYYY-MM-DD) must not be after today. */
  static notInFuture(control: AbstractControl): ValidationErrors | null {
    const v = control.value as string | null;
    if (!v) return null;
    return v > today() ? { futureDate: true } : null;
  }

  static hours(control: AbstractControl): ValidationErrors | null {
    const v = control.value;
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (Number.isNaN(n)) return { hours: true };
    return n < 0 || n > 24 ? { hours: true } : null;
  }

  /** Requires the given field when the predicate on the parent group is true. */
  static requiredWhen(predicate: (group: AbstractControl) => boolean): ValidatorFn {
    return (control) => {
      const parent = control.parent;
      if (!parent || !predicate(parent)) return null;
      const v = control.value;
      return v === null || v === undefined || v === '' ? { required: true } : null;
    };
  }

  /** Debounced async uniqueness check. */
  static unique(check: (value: string) => Observable<boolean>, debounceMs = 300): AsyncValidatorFn {
    return (control) => {
      const v = (control.value as string | null)?.trim();
      if (!v) return of(null);
      return timer(debounceMs).pipe(
        switchMap(() => check(v)),
        map((taken) => (taken ? { notUnique: true } : null)),
      );
    };
  }
}
