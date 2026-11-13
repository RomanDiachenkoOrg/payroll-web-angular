import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Department, Employee } from '../models';
import { AuditService } from './audit.service';

export class DepartmentInUseError extends Error {
  constructor(public readonly activeEmployees: number) {
    super(`Cannot delete a department with ${activeEmployees} active employee(s). Reassign or deactivate them first.`);
  }
}

@Injectable({ providedIn: 'root' })
export class DepartmentService {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditService);
  private readonly url = `${environment.apiUrl}/departments`;

  list(): Observable<Department[]> {
    return this.http.get<Department[]>(this.url).pipe(map((d) => [...d].sort((a, b) => a.name.localeCompare(b.name))));
  }

  create(dep: Omit<Department, 'id'>): Observable<Department> {
    return this.http.post<Department>(this.url, dep).pipe(tap((d) => this.audit.record('Create', 'Department', d.id, d.name).subscribe()));
  }

  update(dep: Department): Observable<Department> {
    return this.http.put<Department>(`${this.url}/${dep.id}`, dep).pipe(tap(() => this.audit.record('Update', 'Department', dep.id, dep.name).subscribe()));
  }

  delete(dep: Department): Observable<void> {
    return this.http.get<Employee[]>(`${environment.apiUrl}/employees`).pipe(
      map((emps) => emps.filter((e) => e.departmentId === dep.id && e.status === 'Active').length),
      switchMap((active) => {
        if (active > 0) {
          return throwError(() => new DepartmentInUseError(active));
        }
        return this.http.delete<void>(`${this.url}/${dep.id}`);
      }),
      tap(() => this.audit.record('Delete', 'Department', dep.id, dep.name).subscribe()),
    );
  }
}
