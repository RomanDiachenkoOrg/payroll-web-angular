export type TimesheetStatus = 'Draft' | 'Submitted' | 'Approved' | 'Rejected';

export interface TimesheetEntry {
  date: string;
  hours: number;
}

export interface Timesheet {
  id: number;
  employeeId: number;
  /** Monday of the week, ISO date. */
  weekStart: string;
  entries: TimesheetEntry[];
  status: TimesheetStatus;
  notes?: string;
  rejectionReason?: string | null;
  submittedAt?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
}

export const TIMESHEET_STATUSES: TimesheetStatus[] = ['Draft', 'Submitted', 'Approved', 'Rejected'];

export function totalHours(ts: Pick<Timesheet, 'entries'>): number {
  return ts.entries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
}
