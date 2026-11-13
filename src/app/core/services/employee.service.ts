import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Employee, SalaryHistory, fullName } from '../models';
import { today } from '../utils/date.utils';
import { AuditService } from './audit.service';

export interface RaiseRequest {
  effectiveDate: string;
  amount: number;
  reason: string;
}

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditService);
  private readonly url = `${environment.apiUrl}/employees`;
  private readonly historyUrl = `${environment.apiUrl}/salaryHistory`;

  list(): Observable<Employee[]> {
    return this.http.get<Employee[]>(this.url);
  }

  get(id: number): Observable<Employee> {
    return this.http.get<Employee>(`${this.url}/${id}`);
  }

  isEmailTaken(email: string, excludeId?: number | null): Observable<boolean> {
    const value = email.trim();
    return this.list().pipe(map((all) => all.some((e) => e.email === value && e.id !== excludeId)));
  }

  create(data: Omit<Employee, 'id'>): Observable<Employee> {
    return this.http.post<Employee>(this.url, data).pipe(
      switchMap((created) =>
        this.http
          .post<SalaryHistory>(this.historyUrl, {
            employeeId: created.id,
            effectiveDate: created.hireDate,
            payType: created.payType,
            amount: (created.payType === 'Salaried' ? created.annualSalary : created.hourlyRate) ?? 0,
            reason: 'Starting salary',
          })
          .pipe(map(() => created)),
      ),
      tap((e) => this.audit.record('Create', 'Employee', e.id, fullName(e)).subscribe()),
    );
  }

  update(employee: Employee): Observable<Employee> {
    return this.http
      .put<Employee>(`${this.url}/${employee.id}`, employee)
      .pipe(tap(() => this.audit.record('Update', 'Employee', employee.id, fullName(employee)).subscribe()));
  }

  deactivate(employee: Employee): Observable<Employee> {
    const updated: Employee = { ...employee, status: 'Inactive', terminationDate: today() };
    return this.http
      .put<Employee>(`${this.url}/${employee.id}`, updated)
      .pipe(tap(() => this.audit.record('Deactivate', 'Employee', employee.id, fullName(employee)).subscribe()));
  }

  reactivate(employee: Employee): Observable<Employee> {
    const updated: Employee = { ...employee, status: 'Active', terminationDate: null };
    return this.http
      .put<Employee>(`${this.url}/${employee.id}`, updated)
      .pipe(tap(() => this.audit.record('Reactivate', 'Employee', employee.id, fullName(employee)).subscribe()));
  }

  salaryHistory(employeeId: number): Observable<SalaryHistory[]> {
    return this.http
      .get<SalaryHistory[]>(this.historyUrl)
      .pipe(map((rows) => rows.filter((r) => r.employeeId === employeeId).sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))));
  }

  /** Records a salary change and applies it to the employee record. */
  addRaise(employee: Employee, raise: RaiseRequest): Observable<Employee> {
    const record: Omit<SalaryHistory, 'id'> = {
      employeeId: employee.id,
      effectiveDate: raise.effectiveDate,
      payType: employee.payType,
      amount: raise.amount,
      reason: raise.reason,
    };
    const updated: Employee =
      employee.payType === 'Salaried' ? { ...employee, annualSalary: raise.amount } : { ...employee, hourlyRate: raise.amount };
    return this.http.post<SalaryHistory>(this.historyUrl, record).pipe(
      switchMap(() => this.http.put<Employee>(`${this.url}/${employee.id}`, updated)),
      tap(() =>
        this.audit.record('Raise', 'Employee', employee.id, `${fullName(employee)}: ${raise.amount} from ${raise.effectiveDate}`).subscribe(),
      ),
    );
  }
}
