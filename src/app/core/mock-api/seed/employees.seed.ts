import { Department, Employee, EmployeeStatus, PayType, SalaryHistory } from '../../models';

export const DEPARTMENTS: Department[] = [
  { id: 1, name: 'Engineering', code: 'ENG', costCenter: 'CC-100', description: 'Product development, infrastructure and IT support.' },
  { id: 2, name: 'Finance', code: 'FIN', costCenter: 'CC-200', description: 'Accounting, payroll and financial planning.' },
  { id: 3, name: 'Sales', code: 'SAL', costCenter: 'CC-300', description: 'New business and account management.' },
  { id: 4, name: 'Operations', code: 'OPS', costCenter: 'CC-400', description: 'Warehouse, logistics and facilities.' },
  { id: 5, name: 'HR', code: 'HR', costCenter: 'CC-500', description: 'People operations and recruiting.' },
];

type Row = [
  id: number,
  first: string,
  last: string,
  dept: number,
  position: string,
  payType: PayType,
  amount: number,
  hireDate: string,
  status: EmployeeStatus,
  pension: boolean,
  deductions: [number, number][],
  terminated?: string,
];

const ROWS: Row[] = [
  [1, 'Olivia', 'Carter', 5, 'HR Director', 'Salaried', 98000, '2016-03-14', 'Active', true, [[1, 120]]],
  [2, 'Marcus', 'Reed', 1, 'Engineering Manager', 'Salaried', 135000, '2017-06-01', 'Active', true, [[1, 120], [2, 25]]],
  [3, 'Priya', 'Nair', 1, 'Senior Software Engineer', 'Salaried', 118000, '2018-09-10', 'Active', true, [[1, 120]]],
  [4, 'Daniel', 'Kim', 1, 'Software Engineer', 'Salaried', 92000, '2021-02-15', 'Active', false, [[1, 120]]],
  [5, 'Ethan', 'Brooks', 1, 'Support Technician', 'Hourly', 28.5, '2022-04-04', 'Active', true, [[1, 120]]],
  [6, 'Sofia', 'Alvarez', 1, 'DevOps Engineer', 'Salaried', 105000, '2019-11-18', 'Active', true, [[1, 120], [2, 25]]],
  [7, 'Liam', "O'Connor", 1, 'Junior Developer', 'Salaried', 64000, '2024-07-01', 'Active', false, []],
  [8, 'Hannah', 'Weber', 1, 'Software Engineer', 'Salaried', 89000, '2020-01-20', 'Inactive', false, [], '2025-12-31'],
  [9, 'Noah', 'Patel', 1, 'IT Support Specialist', 'Hourly', 24, '2023-03-13', 'Active', false, [[4, 40]]],
  [10, 'Grace', 'Thompson', 2, 'Finance Manager', 'Salaried', 112000, '2015-08-03', 'Active', true, [[1, 120]]],
  [11, 'Lucas', 'Martin', 2, 'Senior Accountant', 'Salaried', 84000, '2019-05-06', 'Active', true, [[1, 120], [2, 25]]],
  [12, 'Emma', 'Fischer', 2, 'Payroll Specialist', 'Salaried', 68000, '2021-10-11', 'Active', true, [[1, 120]]],
  [13, 'Oliver', 'Wright', 2, 'Accounts Clerk', 'Hourly', 21.75, '2023-09-04', 'Active', false, []],
  [14, 'Ava', 'Rossi', 2, 'Financial Analyst', 'Salaried', 76000, '2020-06-22', 'Inactive', false, [], '2026-05-31'],
  [15, 'James', 'Walker', 3, 'Sales Director', 'Salaried', 125000, '2016-11-07', 'Active', true, [[1, 120], [4, 40]]],
  [16, 'Mia', 'Johnson', 3, 'Account Executive', 'Salaried', 72000, '2020-03-02', 'Active', false, [[1, 120]]],
  [17, 'Benjamin', 'Lee', 3, 'Account Executive', 'Salaried', 70000, '2022-01-10', 'Active', true, [[1, 120]]],
  [18, 'Chloe', 'Dubois', 3, 'Sales Development Rep', 'Hourly', 22, '2024-02-19', 'Active', false, []],
  [19, 'Henry', 'Novak', 3, 'Account Executive', 'Salaried', 69000, '2019-07-15', 'Inactive', false, [], '2024-10-31'],
  [20, 'Isabella', 'Garcia', 4, 'Operations Manager', 'Salaried', 97000, '2017-04-24', 'Active', true, [[1, 120], [3, 15]]],
  [21, 'Jack', 'Wilson', 4, 'Warehouse Lead', 'Hourly', 26, '2018-08-13', 'Active', true, [[3, 15]]],
  [22, 'Lily', 'Chen', 4, 'Logistics Coordinator', 'Hourly', 23.5, '2021-05-17', 'Active', false, [[3, 15]]],
  [23, 'Samuel', 'Okafor', 4, 'Facilities Technician', 'Hourly', 25.25, '2022-10-03', 'Active', false, [[1, 120], [3, 15]]],
  [24, 'Zoe', 'Murphy', 5, 'HR Generalist', 'Salaried', 62000, '2022-08-29', 'Active', true, [[1, 120]]],
  [25, 'Adam', 'Kowalski', 5, 'Recruiter', 'Salaried', 58000, '2025-01-06', 'Active', false, []],
  [26, 'Ruby', 'Hughes', 4, 'Driver', 'Hourly', 20, '2020-02-03', 'Inactive', false, [], '2025-08-15'],
];

function emailFor(first: string, last: string): string {
  return `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + '@acme.test';
}

export const EMPLOYEES: Employee[] = ROWS.map(
  ([id, firstName, lastName, departmentId, position, payType, amount, hireDate, status, pensionOptIn, deductions, terminated]) => ({
    id,
    firstName,
    lastName,
    email: emailFor(firstName, lastName),
    phone: `+1 555 01${String(id).padStart(2, '0')}`,
    position,
    departmentId,
    payType,
    annualSalary: payType === 'Salaried' ? amount : null,
    hourlyRate: payType === 'Hourly' ? amount : null,
    hireDate,
    status,
    pensionOptIn,
    deductions: deductions.map(([deductionTypeId, value]) => ({ deductionTypeId, amount: value })),
    terminationDate: terminated ?? null,
  }),
);

/** Employees that received one or two raises since hire: [employeeId, effectiveDate, reason][] */
const RAISES: [number, string, string][] = [
  [2, '2021-01-01', 'Promotion to Engineering Manager'],
  [2, '2024-01-01', 'Annual review'],
  [3, '2022-04-01', 'Promotion to Senior'],
  [5, '2024-04-01', 'Annual review'],
  [6, '2023-01-01', 'Market adjustment'],
  [10, '2020-01-01', 'Promotion to Finance Manager'],
  [11, '2023-07-01', 'Annual review'],
  [15, '2022-01-01', 'Annual review'],
  [20, '2023-01-01', 'Annual review'],
  [21, '2021-08-01', 'Promotion to Warehouse Lead'],
  [21, '2025-08-01', 'Annual review'],
  [24, '2025-09-01', 'Annual review'],
];

function buildSalaryHistory(): SalaryHistory[] {
  const history: SalaryHistory[] = [];
  let nextId = 1;
  for (const e of EMPLOYEES) {
    const current = (e.payType === 'Salaried' ? e.annualSalary : e.hourlyRate) ?? 0;
    const raises = RAISES.filter(([id]) => id === e.id);
    // Walk backwards from the current amount: each raise was roughly 8%.
    const amounts: number[] = [current];
    for (let i = 0; i < raises.length; i++) {
      const prev = amounts[0] / 1.08;
      amounts.unshift(e.payType === 'Salaried' ? Math.round(prev / 500) * 500 : Math.round(prev * 4) / 4);
    }
    history.push({ id: nextId++, employeeId: e.id, effectiveDate: e.hireDate, payType: e.payType, amount: amounts[0], reason: 'Starting salary' });
    raises.forEach(([, date, reason], i) => {
      history.push({ id: nextId++, employeeId: e.id, effectiveDate: date, payType: e.payType, amount: amounts[i + 1], reason });
    });
  }
  return history;
}

export const SALARY_HISTORY: SalaryHistory[] = buildSalaryHistory();
