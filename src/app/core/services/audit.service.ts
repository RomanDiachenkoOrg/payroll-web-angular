import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuditLogEntry } from '../models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/auditLogs`;

  list(): Observable<AuditLogEntry[]> {
    return this.http
      .get<AuditLogEntry[]>(this.url)
      .pipe(map((rows) => [...rows].sort((a, b) => b.timestamp.localeCompare(a.timestamp))));
  }

  /** Fire-and-forget audit record; failures are swallowed so they never block the user action. */
  record(action: string, entity: string, entityId: number | string | null, details = ''): Observable<unknown> {
    const entry: Omit<AuditLogEntry, 'id'> = {
      timestamp: new Date().toISOString(),
      userEmail: this.auth.user()?.email ?? 'system',
      action,
      entity,
      entityId,
      details,
    };
    return this.http.post(this.url, entry).pipe(catchError(() => of(null)));
  }
}
