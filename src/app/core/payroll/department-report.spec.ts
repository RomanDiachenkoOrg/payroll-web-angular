import { Department, Payslip } from '../models';
import { payrollCostByDepartment, totalsRow } from './department-report';

describe('payrollCostByDepartment', () => {
  const departments: Department[] = [
    { id: 1, name: 'Engineering', code: 'ENG', costCenter: 'CC-100' },
    { id: 2, name: 'Finance', code: 'FIN', costCenter: 'CC-200' },
    { id: 3, name: 'Sales', code: 'SAL', costCenter: 'CC-300' },
  ];

  const slip = (employeeId: number, departmentId: number, gross: number): Payslip => ({
    id: employeeId * 10 + departmentId,
    payRunId: 1,
    period: '2026-10',
    payDate: '2026-10-30',
    employeeId,
    employeeName: `E${employeeId}`,
    departmentId,
    payType: 'Salaried',
    regularHours: 0,
    overtimeHours: 0,
    gross,
    tax: gross * 0.1,
    social: gross * 0.05,
    pension: 0,
    otherDeductions: [{ name: 'Health insurance', amount: 120 }],
    net: gross * 0.85 - 120,
  });

  it('groups by department, counts distinct employees and sorts by gross', () => {
    const rows = payrollCostByDepartment([slip(1, 1, 5000), slip(1, 1, 5000), slip(2, 2, 3000), slip(3, 1, 4000)], departments);
    expect(rows.map((r) => r.department)).toEqual(['Engineering', 'Finance', 'Sales']);
    expect(rows[0].employees).toBe(2);
    expect(rows[0].gross).toBe(14000);
    expect(rows[0].other).toBe(360);
    expect(rows[2].gross).toBe(0);
  });

  it('totals all rows', () => {
    const t = totalsRow(payrollCostByDepartment([slip(1, 1, 5000), slip(2, 2, 3000)], departments));
    expect(t.gross).toBe(8000);
    expect(t.employees).toBe(2);
  });
});
