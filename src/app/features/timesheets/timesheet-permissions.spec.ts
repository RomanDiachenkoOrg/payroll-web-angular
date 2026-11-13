import { Employee, Timesheet, User } from '../../core/models';
import { canDecide, canEdit, isVisibleTo } from './timesheet-permissions';

const admin: User = { id: 1, email: 'admin@acme.test', name: 'Admin', role: 'Admin', employeeId: 1, departmentId: 5, active: true };
const manager: User = { id: 2, email: 'manager@acme.test', name: 'Manager', role: 'Manager', employeeId: 2, departmentId: 1, active: true };
const worker: User = { id: 3, email: 'employee@acme.test', name: 'Worker', role: 'Employee', employeeId: 5, departmentId: 1, active: true };

const eng = { id: 5, departmentId: 1 } as Employee;
const ops = { id: 21, departmentId: 4 } as Employee;

function ts(status: Timesheet['status'], employeeId = 5): Timesheet {
  return { id: 1, employeeId, weekStart: '2026-11-02', entries: [], status };
}

describe('timesheet permissions', () => {
  it('managers decide only on submitted timesheets of their department', () => {
    expect(canDecide(manager, ts('Submitted'), eng)).toBeTrue();
    expect(canDecide(manager, ts('Submitted', 21), ops)).toBeFalse();
    expect(canDecide(manager, ts('Draft'), eng)).toBeFalse();
  });

  it('admins decide on any submitted timesheet, employees never', () => {
    expect(canDecide(admin, ts('Submitted', 21), ops)).toBeTrue();
    expect(canDecide(worker, ts('Submitted'), eng)).toBeFalse();
  });

  it('owners edit drafts and rejected timesheets only', () => {
    expect(canEdit(worker, ts('Draft'))).toBeTrue();
    expect(canEdit(worker, ts('Rejected'))).toBeTrue();
    expect(canEdit(worker, ts('Submitted'))).toBeFalse();
    expect(canEdit(worker, ts('Draft', 9))).toBeFalse();
  });

  it('employees only see their own timesheets', () => {
    expect(isVisibleTo(worker, ts('Approved'), eng)).toBeTrue();
    expect(isVisibleTo(worker, ts('Approved', 21), ops)).toBeFalse();
    expect(isVisibleTo(manager, ts('Approved', 21), ops)).toBeFalse();
  });
});
