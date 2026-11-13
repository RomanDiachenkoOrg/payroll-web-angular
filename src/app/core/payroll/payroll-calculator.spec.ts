import { DEFAULT_SETTINGS, DeductionType, Employee } from '../models';
import { calculateIncomeTax, calculatePay, roundMoney, summarizeHours } from './payroll-calculator';

const deductionTypes: DeductionType[] = [{ id: 1, code: 'HEALTH', name: 'Health insurance', defaultAmount: 120 }];

function employee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: 1,
    firstName: 'Test',
    lastName: 'Person',
    email: 'test.person@acme.test',
    position: 'Engineer',
    departmentId: 1,
    payType: 'Salaried',
    annualSalary: 60000,
    hourlyRate: null,
    hireDate: '2020-01-01',
    status: 'Active',
    pensionOptIn: false,
    deductions: [],
    ...overrides,
  };
}

function week(hours: number[]) {
  return { entries: hours.map((h, i) => ({ date: `2026-10-0${i + 5}`, hours: h })) };
}

describe('payroll calculator', () => {
  describe('roundMoney', () => {
    it('rounds half up to 2 decimals', () => {
      expect(roundMoney(1.005)).toBe(1.01);
      expect(roundMoney(2.675)).toBe(2.68);
      expect(roundMoney(10)).toBe(10);
      expect(roundMoney(-1.005)).toBe(-1.01);
    });
  });

  describe('calculateIncomeTax', () => {
    const brackets = DEFAULT_SETTINGS.taxBrackets;

    it('charges nothing up to 1000', () => {
      expect(calculateIncomeTax(0, brackets)).toBe(0);
      expect(calculateIncomeTax(1000, brackets)).toBe(0);
    });

    it('charges 15% between 1000 and 4000', () => {
      expect(calculateIncomeTax(2000, brackets)).toBe(150);
      expect(calculateIncomeTax(4000, brackets)).toBe(450);
    });

    it('charges 25% above 4000', () => {
      expect(calculateIncomeTax(5000, brackets)).toBe(700);
      expect(calculateIncomeTax(10000, brackets)).toBe(1950);
    });
  });

  describe('summarizeHours', () => {
    it('counts hours above 40 per week as overtime', () => {
      const s = summarizeHours([week([9, 9, 9, 9, 9, 0, 0]), week([8, 8, 8, 8, 8, 0, 0])]);
      expect(s).toEqual({ regular: 80, overtime: 5 });
    });

    it('does not carry overtime between weeks', () => {
      const s = summarizeHours([week([10, 10, 10, 10, 0, 0, 0]), week([4, 4, 4, 4, 4, 0, 0])]);
      expect(s).toEqual({ regular: 60, overtime: 0 });
    });
  });

  describe('calculatePay', () => {
    it('pays salaried employees a twelfth of the annual salary', () => {
      const r = calculatePay(employee({ annualSalary: 60000 }), { regular: 0, overtime: 0 }, DEFAULT_SETTINGS, deductionTypes);
      expect(r.gross).toBe(5000);
      expect(r.tax).toBe(700);
      expect(r.social).toBe(250);
      expect(r.pension).toBe(0);
      expect(r.net).toBe(4050);
    });

    it('applies overtime at 1.5x for hourly employees', () => {
      const e = employee({ payType: 'Hourly', annualSalary: null, hourlyRate: 20 });
      const r = calculatePay(e, { regular: 160, overtime: 4 }, DEFAULT_SETTINGS, deductionTypes);
      expect(r.gross).toBe(3320);
      expect(r.regularHours).toBe(160);
      expect(r.overtimeHours).toBe(4);
    });

    it('deducts pension only when opted in, plus other deductions', () => {
      const e = employee({ annualSalary: 36000, pensionOptIn: true, deductions: [{ deductionTypeId: 1, amount: 120 }] });
      const r = calculatePay(e, { regular: 0, overtime: 0 }, DEFAULT_SETTINGS, deductionTypes);
      expect(r.gross).toBe(3000);
      expect(r.tax).toBe(300);
      expect(r.social).toBe(150);
      expect(r.pension).toBe(90);
      expect(r.otherDeductions).toEqual([{ name: 'Health insurance', amount: 120 }]);
      expect(r.net).toBe(2340);
    });
  });
});
