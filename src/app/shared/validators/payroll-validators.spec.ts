import { fakeAsync, tick } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { of } from 'rxjs';

import { addDays, today } from '../../core/utils/date.utils';
import { PayrollValidators } from './payroll-validators';

describe('PayrollValidators', () => {
  it('email requires a domain with a TLD', () => {
    expect(PayrollValidators.email(new FormControl('jane@acme.test'))).toBeNull();
    expect(PayrollValidators.email(new FormControl('jane@acme'))).toEqual({ email: true });
    expect(PayrollValidators.email(new FormControl('not an email'))).toEqual({ email: true });
    expect(PayrollValidators.email(new FormControl(''))).toBeNull();
  });

  it('positive rejects zero and negatives', () => {
    expect(PayrollValidators.positive(new FormControl(1))).toBeNull();
    expect(PayrollValidators.positive(new FormControl(0))).toEqual({ positive: true });
    expect(PayrollValidators.positive(new FormControl(-5))).toEqual({ positive: true });
    expect(PayrollValidators.positive(new FormControl(null))).toBeNull();
  });

  it('notInFuture accepts today and past dates only', () => {
    expect(PayrollValidators.notInFuture(new FormControl(today()))).toBeNull();
    expect(PayrollValidators.notInFuture(new FormControl('2020-01-01'))).toBeNull();
    expect(PayrollValidators.notInFuture(new FormControl(addDays(today(), 1)))).toEqual({ futureDate: true });
  });

  it('hours must be within 0-24', () => {
    expect(PayrollValidators.hours(new FormControl(0))).toBeNull();
    expect(PayrollValidators.hours(new FormControl(24))).toBeNull();
    expect(PayrollValidators.hours(new FormControl(24.5))).toEqual({ hours: true });
    expect(PayrollValidators.hours(new FormControl(-1))).toEqual({ hours: true });
  });

  it('requiredWhen only applies when the predicate holds', () => {
    const group = new FormGroup({
      payType: new FormControl('Hourly'),
      hourlyRate: new FormControl<number | null>(null, PayrollValidators.requiredWhen((g) => g.value.payType === 'Hourly')),
    });
    group.controls.hourlyRate.updateValueAndValidity();
    expect(group.controls.hourlyRate.hasError('required')).toBeTrue();

    group.controls.payType.setValue('Salaried');
    group.controls.hourlyRate.updateValueAndValidity();
    expect(group.controls.hourlyRate.valid).toBeTrue();
  });

  it('unique reports notUnique when the check returns true', fakeAsync(() => {
    const ctrl = new FormControl('taken@acme.test', { asyncValidators: PayrollValidators.unique(() => of(true), 100) });
    tick(100);
    expect(ctrl.hasError('notUnique')).toBeTrue();
  }));
});
