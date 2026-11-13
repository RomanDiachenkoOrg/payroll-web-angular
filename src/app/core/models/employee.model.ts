export type PayType = 'Salaried' | 'Hourly';
export type EmployeeStatus = 'Active' | 'Inactive';

export interface EmployeeDeduction {
  deductionTypeId: number;
  amount: number;
}

export interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  position: string;
  departmentId: number;
  payType: PayType;
  /** Annual salary in USD, salaried employees only. */
  annualSalary?: number | null;
  /** Hourly rate in USD, hourly employees only. */
  hourlyRate?: number | null;
  hireDate: string;
  status: EmployeeStatus;
  pensionOptIn: boolean;
  deductions: EmployeeDeduction[];
  terminationDate?: string | null;
}

export interface SalaryHistory {
  id: number;
  employeeId: number;
  effectiveDate: string;
  payType: PayType;
  /** Annual salary or hourly rate depending on payType. */
  amount: number;
  reason: string;
}

export function fullName(e: Pick<Employee, 'firstName' | 'lastName'>): string {
  return `${e.firstName} ${e.lastName}`;
}
