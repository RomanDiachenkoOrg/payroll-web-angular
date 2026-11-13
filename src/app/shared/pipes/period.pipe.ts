import { Pipe, PipeTransform } from '@angular/core';

import { formatPeriod } from '../../core/utils/date.utils';

/** "2026-10" -> "October 2026" */
@Pipe({ name: 'period' })
export class PeriodPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return value ? formatPeriod(value) : '';
  }
}
