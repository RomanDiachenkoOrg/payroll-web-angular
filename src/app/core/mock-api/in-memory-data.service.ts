import { Injectable } from '@angular/core';
import { InMemoryDbService, RequestInfo, ResponseOptions, STATUS } from 'angular-in-memory-web-api';
import { Observable } from 'rxjs';

import { LoginRequest, User } from '../models';
import { DEPARTMENTS, EMPLOYEES, SALARY_HISTORY } from './seed/employees.seed';
import { AUDIT_LOGS, DEDUCTION_TYPES, PAY_RUNS, PAYSLIPS, SETTINGS, TIMESHEETS, USERS } from './seed/payroll.seed';

/** All demo accounts share this password. */
const DEMO_PASSWORD = 'Passw0rd!';

interface Db {
  departments: unknown[];
  employees: unknown[];
  salaryHistory: unknown[];
  timesheets: unknown[];
  payRuns: unknown[];
  payslips: unknown[];
  deductionTypes: unknown[];
  settings: unknown[];
  users: User[];
  auditLogs: unknown[];
}

/**
 * Mock REST backend served by angular-in-memory-web-api.
 * Data lives in memory for the lifetime of the browser tab.
 */
@Injectable({ providedIn: 'root' })
export class InMemoryDataService implements InMemoryDbService {
  createDb(): Db {
    return structuredClone({
      departments: DEPARTMENTS,
      employees: EMPLOYEES,
      salaryHistory: SALARY_HISTORY,
      timesheets: TIMESHEETS,
      payRuns: PAY_RUNS,
      payslips: PAYSLIPS,
      deductionTypes: DEDUCTION_TYPES,
      settings: SETTINGS,
      users: USERS,
      auditLogs: AUDIT_LOGS,
    });
  }

  /** POST api/auth/login */
  post(reqInfo: RequestInfo): Observable<unknown> | undefined {
    if (reqInfo.collectionName === 'auth' && reqInfo.id === 'login') {
      return this.login(reqInfo);
    }
    return undefined; // default collection handling
  }

  private login(reqInfo: RequestInfo): Observable<unknown> {
    const body = reqInfo.utils.getJsonBody(reqInfo.req) as LoginRequest;
    const db = reqInfo.utils.getDb() as Db;
    const email = (body?.email ?? '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);

    return reqInfo.utils.createResponse$(() => {
      const res: ResponseOptions = { headers: reqInfo.headers, url: reqInfo.url };
      if (!user || body.password !== DEMO_PASSWORD) {
        return { ...res, status: STATUS.UNAUTHORIZED, body: { message: 'Invalid email or password.' } };
      }
      if (!user.active) {
        return { ...res, status: STATUS.FORBIDDEN, body: { message: 'This account has been disabled.' } };
      }
      user.lastLoginAt = new Date().toISOString();
      const token = 'demo.' + btoa(JSON.stringify({ sub: user.id, role: user.role, iat: Date.now() }));
      return { ...res, status: STATUS.OK, body: { token, user: { ...user } } };
    });
  }
}
