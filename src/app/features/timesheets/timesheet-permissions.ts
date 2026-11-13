import { Employee, Timesheet, User } from '../../core/models';

/** Admins decide on any timesheet, managers only on their own department's (but never their own). */
export function canDecide(user: User | null, ts: Timesheet, employee: Employee | undefined): boolean {
  if (!user || ts.status !== 'Submitted') return false;
  if (user.role === 'Admin') return true;
  return user.role === 'Manager' && !!employee && employee.departmentId === user.departmentId && employee.id !== user.employeeId;
}

/** Draft and rejected timesheets can be edited by their owner or an admin. */
export function canEdit(user: User | null, ts: Pick<Timesheet, 'status' | 'employeeId'>): boolean {
  if (!user) return false;
  if (ts.status !== 'Draft' && ts.status !== 'Rejected') return false;
  return user.role === 'Admin' || ts.employeeId === user.employeeId;
}

/** Which timesheets a user may see in the list. */
export function isVisibleTo(user: User | null, ts: Timesheet, employee: Employee | undefined): boolean {
  if (!user) return false;
  if (user.role === 'Admin') return true;
  if (user.role === 'Manager') return ts.employeeId === user.employeeId || employee?.departmentId === user.departmentId;
  return ts.employeeId === user.employeeId;
}
