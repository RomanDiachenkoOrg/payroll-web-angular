import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

/** Extracts a human readable message from an API error. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { message?: string; body?: { error?: string } } | string | null;
    if (typeof body === 'string' && body) return body;
    if (body && typeof body === 'object') {
      if (body.message) return body.message;
      if (body.body?.error) return body.body.error;
    }
    return err.status === 0 ? 'Network error. Please try again.' : `Request failed (${err.status}).`;
  }
  return err instanceof Error ? err.message : 'Unexpected error.';
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const notify = inject(NotificationService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        const isLogin = req.url.endsWith('/auth/login');
        if (err.status === 401 && !isLogin) {
          auth.logout();
          notify.error('Your session has expired. Please sign in again.');
        } else if (err.status >= 500 || err.status === 0) {
          notify.error(apiErrorMessage(err));
        }
      }
      return throwError(() => err);
    }),
  );
};
