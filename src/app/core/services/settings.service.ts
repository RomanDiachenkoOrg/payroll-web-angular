import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DEFAULT_SETTINGS, DeductionType, PayrollSettings, User } from '../models';
import { AuditService } from './audit.service';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditService);
  private readonly api = environment.apiUrl;

  get(): Observable<PayrollSettings> {
    return this.http.get<PayrollSettings[]>(`${this.api}/settings`).pipe(map((rows) => rows[0] ?? DEFAULT_SETTINGS));
  }

  save(settings: PayrollSettings): Observable<PayrollSettings> {
    return this.http
      .put<PayrollSettings>(`${this.api}/settings/${settings.id}`, settings)
      .pipe(tap(() => this.audit.record('Update', 'Settings', settings.id, 'Tax brackets and contribution rates').subscribe()));
  }

  deductionTypes(): Observable<DeductionType[]> {
    return this.http.get<DeductionType[]>(`${this.api}/deductionTypes`);
  }

  users(): Observable<User[]> {
    return this.http.get<User[]>(`${this.api}/users`);
  }
}
