import { Pipe, PipeTransform } from '@angular/core';

import { Department } from '../../core/models';

@Pipe({ name: 'departmentName' })
export class DepartmentNamePipe implements PipeTransform {
  transform(id: number | null | undefined, departments: Department[] | null | undefined): string {
    if (id === null || id === undefined) return '';
    return departments?.find((d) => d.id === id)?.name ?? `#${id}`;
  }
}
