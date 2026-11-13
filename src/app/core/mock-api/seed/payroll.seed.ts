import {
  AuditLogEntry,
  DEFAULT_SETTINGS,
  DeductionType,
  PayRun,
  Payslip,
  Timesheet,
  TimesheetStatus,
  User,
  fullName,
} from '../../models';
import { calculatePay, roundMoney, summarizeHours } from '../../payroll/payroll-calculator';
import { addDays, lastDayOfPeriod, periodOf } from '../../utils/date.utils';
import { EMPLOYEES } from './employees.seed';

export const DEDUCTION_TYPES: DeductionType[] = [
  { id: 1, code: 'HEALTH', name: 'Health insurance', defaultAmount: 120 },
  { id: 2, code: 'DENTAL', name: 'Dental plan', defaultAmount: 25 },
  { id: 3, code: 'UNION', name: 'Union dues', defaultAmount: 15 },
  { id: 4, code: 'PARKING', name: 'Parking', defaultAmount: 40 },
];

export const USERS: User[] = [
  { id: 1, email: 'admin@acme.test', name: 'Olivia Carter', role: 'Admin', departmentId: 5, employeeId: 1, active: true, lastLoginAt: '2026-11-10T08:12:00Z' },
  { id: 2, email: 'manager@acme.test', name: 'Marcus Reed', role: 'Manager', departmentId: 1, employeeId: 2, active: true, lastLoginAt: '2026-11-09T16:40:00Z' },
  { id: 3, email: 'employee@acme.test', name: 'Ethan Brooks', role: 'Employee', departmentId: 1, employeeId: 5, active: true, lastLoginAt: '2026-11-07T09:05:00Z' },
  { id: 4, email: 'grace.thompson@acme.test', name: 'Grace Thompson', role: 'Manager', departmentId: 2, employeeId: 10, active: true, lastLoginAt: '2026-10-30T11:22:00Z' },
  { id: 5, email: 'isabella.garcia@acme.test', name: 'Isabella Garcia', role: 'Manager', departmentId: 4, employeeId: 20, active: true, lastLoginAt: null },
  { id: 6, email: 'hannah.weber@acme.test', name: 'Hannah Weber', role: 'Employee', departmentId: 1, employeeId: 8, active: false, lastLoginAt: '2025-12-19T14:00:00Z' },
];

/** Daily hour patterns (Mon..Sun). */
const STANDARD = [8, 8, 8, 8, 8, 0, 0];
const LONG = [9, 9, 9, 9, 9, 0, 0];
const SATURDAY = [8, 8, 8, 8, 8, 4, 0];
const SHORT = [8, 8, 8, 4, 0, 0, 0];

const HOURLY_ACTIVE = EMPLOYEES.filter((e) => e.payType === 'Hourly' && e.status === 'Active').map((e) => e.id);

const PAST_WEEKS = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26'];

function patternFor(employeeId: number, week: string): number[] {
  if (employeeId === 21 && (week.endsWith('-14') || week.endsWith('-12'))) return SATURDAY;
  if (employeeId === 23 && week === '2026-10-19') return LONG;
  if (employeeId === 13 && week === '2026-09-21') return SHORT;
  return STANDARD;
}

function sheet(id: number, employeeId: number, weekStart: string, hours: number[], status: TimesheetStatus, extra: Partial<Timesheet> = {}): Timesheet {
  const submitted = status !== 'Draft' ? `${addDays(weekStart, 4)}T17:30:00Z` : null;
  const decided = status === 'Approved' || status === 'Rejected' ? `${addDays(weekStart, 7)}T10:00:00Z` : null;
  return {
    id,
    employeeId,
    weekStart,
    entries: hours.map((h, i) => ({ date: addDays(weekStart, i), hours: h })),
    status,
    notes: '',
    rejectionReason: null,
    submittedAt: submitted,
    decidedBy: decided ? 'manager@acme.test' : null,
    decidedAt: decided,
    ...extra,
  };
}

function buildTimesheets(): Timesheet[] {
  const list: Timesheet[] = [];
  let id = 1;
  for (const week of PAST_WEEKS) {
    for (const emp of HOURLY_ACTIVE) {
      list.push(sheet(id++, emp, week, patternFor(emp, week), 'Approved'));
    }
  }
  // Current month
  list.push(sheet(id++, 5, '2026-11-02', STANDARD, 'Approved'));
  list.push(sheet(id++, 9, '2026-11-02', [8, 8, 9, 8, 7, 0, 0], 'Submitted'));
  list.push(sheet(id++, 13, '2026-11-02', STANDARD, 'Submitted'));
  list.push(
    sheet(id++, 18, '2026-11-02', [8, 8, 8, 8, 8, 8, 0], 'Rejected', {
      rejectionReason: 'Saturday hours were not pre-approved. Please move them to notes or correct.',
      decidedBy: 'admin@acme.test',
    }),
  );
  list.push(sheet(id++, 21, '2026-11-02', [9, 9, 9, 9, 8, 0, 0], 'Approved', { decidedBy: 'admin@acme.test' }));
  list.push(sheet(id++, 22, '2026-11-02', [8, 8, 8, 8, 6, 0, 0], 'Submitted'));
  list.push(sheet(id++, 23, '2026-11-02', STANDARD, 'Approved', { decidedBy: 'admin@acme.test' }));
  list.push(sheet(id++, 5, '2026-11-09', [8, 8, 0, 0, 0, 0, 0], 'Draft'));
  list.push(sheet(id++, 21, '2026-11-09', [9, 9, 0, 0, 0, 0, 0], 'Draft'));
  return list;
}

export const TIMESHEETS: Timesheet[] = buildTimesheets();

function employedDuring(e: (typeof EMPLOYEES)[number], period: string): boolean {
  const start = `${period}-01`;
  const end = lastDayOfPeriod(period);
  if (e.hireDate > end) return false;
  if (e.status === 'Inactive') return !!e.terminationDate && e.terminationDate >= start;
  return true;
}

function buildPaidRun(id: number, period: string, payDate: string, firstPayslipId: number): { run: PayRun; payslips: Payslip[] } {
  const payslips: Payslip[] = [];
  let psId = firstPayslipId;
  for (const e of EMPLOYEES.filter((x) => employedDuring(x, period))) {
    const sheets = TIMESHEETS.filter((t) => t.employeeId === e.id && t.status === 'Approved' && periodOf(t.weekStart) === period);
    const calc = calculatePay(e, summarizeHours(sheets), DEFAULT_SETTINGS, DEDUCTION_TYPES);
    payslips.push({
      id: psId++,
      payRunId: id,
      period,
      payDate,
      employeeId: e.id,
      employeeName: fullName(e),
      departmentId: e.departmentId,
      payType: e.payType,
      annualSalary: e.annualSalary ?? null,
      hourlyRate: e.hourlyRate ?? null,
      ...calc,
    });
  }
  const sum = (k: 'gross' | 'tax' | 'social' | 'pension' | 'net') => roundMoney(payslips.reduce((s, p) => s + p[k], 0));
  const run: PayRun = {
    id,
    period,
    payDate,
    status: 'Paid',
    createdAt: `${period}-20T09:00:00Z`,
    createdBy: 'admin@acme.test',
    calculatedAt: `${period}-24T09:15:00Z`,
    approvedAt: `${period}-25T14:00:00Z`,
    approvedBy: 'admin@acme.test',
    paidAt: `${payDate}T08:00:00Z`,
    totals: {
      employees: payslips.length,
      gross: sum('gross'),
      tax: sum('tax'),
      social: sum('social'),
      pension: sum('pension'),
      other: roundMoney(payslips.reduce((s, p) => s + p.otherDeductions.reduce((a, d) => a + d.amount, 0), 0)),
      net: sum('net'),
    },
  };
  return { run, payslips };
}

const september = buildPaidRun(1, '2026-09', '2026-09-30', 1);
const october = buildPaidRun(2, '2026-10', '2026-10-30', september.payslips.length + 1);

export const PAY_RUNS: PayRun[] = [
  september.run,
  october.run,
  {
    id: 3,
    period: '2026-11',
    payDate: '2026-11-30',
    status: 'Draft',
    createdAt: '2026-11-03T10:00:00Z',
    createdBy: 'admin@acme.test',
    totals: null,
  },
];

export const PAYSLIPS: Payslip[] = [...september.payslips, ...october.payslips];

export const SETTINGS = [structuredClone(DEFAULT_SETTINGS)];

export const AUDIT_LOGS: AuditLogEntry[] = [
  { id: 1, timestamp: '2026-09-20T09:00:00Z', userEmail: 'admin@acme.test', action: 'Create', entity: 'PayRun', entityId: 1, details: 'Pay run 2026-09 created' },
  { id: 2, timestamp: '2026-09-24T09:15:00Z', userEmail: 'admin@acme.test', action: 'Calculate', entity: 'PayRun', entityId: 1, details: 'Pay run 2026-09 calculated' },
  { id: 3, timestamp: '2026-09-25T14:00:00Z', userEmail: 'admin@acme.test', action: 'Approve', entity: 'PayRun', entityId: 1, details: 'Pay run 2026-09 approved' },
  { id: 4, timestamp: '2026-09-30T08:00:00Z', userEmail: 'admin@acme.test', action: 'MarkPaid', entity: 'PayRun', entityId: 1, details: 'Pay run 2026-09 marked as paid' },
  { id: 5, timestamp: '2026-10-06T11:32:00Z', userEmail: 'admin@acme.test', action: 'Update', entity: 'Employee', entityId: 24, details: 'Pension opt-in enabled' },
  { id: 6, timestamp: '2026-10-12T10:02:00Z', userEmail: 'manager@acme.test', action: 'Approve', entity: 'Timesheet', entityId: 30, details: 'Week of 2026-10-05' },
  { id: 7, timestamp: '2026-10-20T09:00:00Z', userEmail: 'admin@acme.test', action: 'Create', entity: 'PayRun', entityId: 2, details: 'Pay run 2026-10 created' },
  { id: 8, timestamp: '2026-10-24T09:15:00Z', userEmail: 'admin@acme.test', action: 'Calculate', entity: 'PayRun', entityId: 2, details: 'Pay run 2026-10 calculated' },
  { id: 9, timestamp: '2026-10-25T14:00:00Z', userEmail: 'admin@acme.test', action: 'Approve', entity: 'PayRun', entityId: 2, details: 'Pay run 2026-10 approved' },
  { id: 10, timestamp: '2026-10-30T08:00:00Z', userEmail: 'admin@acme.test', action: 'MarkPaid', entity: 'PayRun', entityId: 2, details: 'Pay run 2026-10 marked as paid' },
  { id: 11, timestamp: '2026-11-03T10:00:00Z', userEmail: 'admin@acme.test', action: 'Create', entity: 'PayRun', entityId: 3, details: 'Pay run 2026-11 created' },
  { id: 12, timestamp: '2026-11-04T15:47:00Z', userEmail: 'admin@acme.test', action: 'Update', entity: 'Department', entityId: 5, details: 'Description updated' },
  { id: 13, timestamp: '2026-11-09T10:00:00Z', userEmail: 'admin@acme.test', action: 'Reject', entity: 'Timesheet', entityId: 60, details: 'Week of 2026-11-02: Saturday hours were not pre-approved' },
  { id: 14, timestamp: '2026-11-09T16:40:00Z', userEmail: 'manager@acme.test', action: 'Login', entity: 'User', entityId: 2, details: 'Signed in' },
  { id: 15, timestamp: '2026-11-10T08:12:00Z', userEmail: 'admin@acme.test', action: 'Login', entity: 'User', entityId: 1, details: 'Signed in' },
];
