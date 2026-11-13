import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Timesheet } from '../models';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class TimesheetService {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditService);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/timesheets`;

  list(): Observable<Timesheet[]> {
    return this.http
      .get<Timesheet[]>(this.url)
      .pipe(map((rows) => [...rows].sort((a, b) => b.weekStart.localeCompare(a.weekStart) || a.employeeId - b.employeeId)));
  }

  get(id: number): Observable<Timesheet> {
    return this.http.get<Timesheet>(`${this.url}/${id}`);
  }

  save(ts: Omit<Timesheet, 'id'> & { id?: number }): Observable<Timesheet> {
    if (ts.id) {
      return this.http.put<Timesheet>(`${this.url}/${ts.id}`, ts);
    }
    return this.http.post<Timesheet>(this.url, ts).pipe(tap((t) => this.audit.record('Create', 'Timesheet', t.id, `Week of ${t.weekStart}`).subscribe()));
  }

  submit(ts: Timesheet): Observable<Timesheet> {
    const updated: Timesheet = { ...ts, status: 'Submitted', submittedAt: new Date().toISOString(), rejectionReason: null };
    return this.http
      .put<Timesheet>(`${this.url}/${ts.id}`, updated)
      .pipe(tap(() => this.audit.record('Submit', 'Timesheet', ts.id, `Week of ${ts.weekStart}`).subscribe()));
  }

  approve(ts: Timesheet): Observable<Timesheet> {
    return this.decide(ts, 'Approved', null);
  }

  reject(ts: Timesheet, reason: string): Observable<Timesheet> {
    return this.decide(ts, 'Rejected', reason);
  }

  private decide(ts: Timesheet, status: 'Approved' | 'Rejected', reason: string | null): Observable<Timesheet> {
    const updated: Timesheet = {
      ...ts,
      status,
      rejectionReason: reason,
      decidedBy: this.auth.user()?.email ?? null,
      decidedAt: new Date().toISOString(),
    };
    const action = status === 'Approved' ? 'Approve' : 'Reject';
    return this.http
      .put<Timesheet>(`${this.url}/${ts.id}`, updated)
      .pipe(tap(() => this.audit.record(action, 'Timesheet', ts.id, `Week of ${ts.weekStart}${reason ? ': ' + reason : ''}`).subscribe()));
  }
}
