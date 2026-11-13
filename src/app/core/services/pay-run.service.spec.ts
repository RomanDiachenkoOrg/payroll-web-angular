import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { DEFAULT_SETTINGS, Employee, PayRun, Timesheet } from '../models';
import { PayRunService } from './pay-run.service';

describe('PayRunService.buildPayslips', () => {
  let service: PayRunService;

  const run: PayRun = { id: 9, period: '2026-10', payDate: '2026-10-30', status: 'Draft', createdAt: '', createdBy: 'admin@acme.test' };

  const base = {
    position: 'X',
    departmentId: 1,
    hireDate: '2020-01-01',
    status: 'Active' as const,
    pensionOptIn: false,
    deductions: [],
  };
  const employees: Employee[] = [
    { ...base, id: 1, firstName: 'Sam', lastName: 'Salaried', email: 's@acme.test', payType: 'Salaried', annualSalary: 48000 },
    { ...base, id: 2, firstName: 'Hana', lastName: 'Hourly', email: 'h@acme.test', payType: 'Hourly', hourlyRate: 20 },
    { ...base, id: 3, firstName: 'Ian', lastName: 'Inactive', email: 'i@acme.test', payType: 'Salaried', annualSalary: 50000, status: 'Inactive' },
    { ...base, id: 4, firstName: 'Nina', lastName: 'New', email: 'n@acme.test', payType: 'Salaried', annualSalary: 50000, hireDate: '2026-12-01' },
  ];

  const sheet = (id: number, weekStart: string, status: Timesheet['status'], hours: number[]): Timesheet => ({
    id,
    employeeId: 2,
    weekStart,
    status,
    entries: hours.map((h, i) => ({ date: weekStart, hours: h + 0 * i })),
  });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    service = TestBed.inject(PayRunService);
  });

  it('includes only active employees hired by the end of the period', () => {
    const lines = service.buildPayslips(run, employees, [], DEFAULT_SETTINGS, []);
    expect(lines.map((l) => l.employeeId).sort()).toEqual([1, 2]);
  });

  it('pays hourly employees from approved timesheets in the period, with weekly overtime', () => {
    const timesheets = [
      sheet(1, '2026-10-05', 'Approved', [9, 9, 9, 9, 9, 0, 0]),
      sheet(2, '2026-10-12', 'Approved', [8, 8, 8, 8, 8, 0, 0]),
      sheet(3, '2026-09-28', 'Approved', [8, 8, 8, 8, 8, 0, 0]), // previous period
      sheet(4, '2026-10-19', 'Draft', [8, 8, 8, 8, 8, 0, 0]),
    ];
    const hana = service.buildPayslips(run, employees, timesheets, DEFAULT_SETTINGS, []).find((l) => l.employeeId === 2)!;
    expect(hana.regularHours).toBe(80);
    expect(hana.overtimeHours).toBe(5);
    expect(hana.gross).toBe(1750);
  });

  it('sums totals for the run', () => {
    const lines = service.buildPayslips(run, employees, [], DEFAULT_SETTINGS, []);
    const totals = service.totals(lines);
    expect(totals.employees).toBe(2);
    expect(totals.gross).toBe(4000);
  });
});
