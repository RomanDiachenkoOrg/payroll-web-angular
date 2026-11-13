import { PayType } from './employee.model';

export type PayRunStatus = 'Draft' | 'Calculated' | 'Approved' | 'Paid';

export interface PayRunTotals {
  employees: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  other: number;
  net: number;
}

export interface PayRun {
  id: number;
  /** Pay period in YYYY-MM format. */
  period: string;
  payDate: string;
  status: PayRunStatus;
  createdAt: string;
  createdBy: string;
  calculatedAt?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  paidAt?: string | null;
  totals?: PayRunTotals | null;
}

export interface PayslipDeduction {
  name: string;
  amount: number;
}

export interface Payslip {
  id: number;
  payRunId: number;
  period: string;
  payDate: string;
  employeeId: number;
  employeeName: string;
  departmentId: number;
  payType: PayType;
  annualSalary?: number | null;
  hourlyRate?: number | null;
  regularHours: number;
  overtimeHours: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  otherDeductions: PayslipDeduction[];
  net: number;
}

export const PAY_RUN_FLOW: PayRunStatus[] = ['Draft', 'Calculated', 'Approved', 'Paid'];
