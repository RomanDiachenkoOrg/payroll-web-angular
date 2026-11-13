import { Department, Payslip } from '../models';
import { roundMoney } from './payroll-calculator';

export interface DepartmentCostRow {
  departmentId: number;
  department: string;
  employees: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  other: number;
  net: number;
}

/** Aggregates payslips into one row per department (departments without payslips get zero rows). */
export function payrollCostByDepartment(payslips: Payslip[], departments: Department[]): DepartmentCostRow[] {
  return departments
    .map((d) => {
      const lines = payslips.filter((p) => p.departmentId === d.id);
      const sum = (f: (p: Payslip) => number) => roundMoney(lines.reduce((s, p) => s + f(p), 0));
      return {
        departmentId: d.id,
        department: d.name,
        employees: new Set(lines.map((l) => l.employeeId)).size,
        gross: sum((p) => p.gross),
        tax: sum((p) => p.tax),
        social: sum((p) => p.social),
        pension: sum((p) => p.pension),
        other: sum((p) => p.otherDeductions.reduce((s, x) => s + x.amount, 0)),
        net: sum((p) => p.net),
      };
    })
    .sort((a, b) => b.gross - a.gross);
}

export function totalsRow(rows: DepartmentCostRow[]): Omit<DepartmentCostRow, 'departmentId' | 'department'> {
  const sum = (k: keyof DepartmentCostRow) => roundMoney(rows.reduce((s, r) => s + (r[k] as number), 0));
  return {
    employees: rows.reduce((s, r) => s + r.employees, 0),
    gross: sum('gross'),
    tax: sum('tax'),
    social: sum('social'),
    pension: sum('pension'),
    other: sum('other'),
    net: sum('net'),
  };
}
