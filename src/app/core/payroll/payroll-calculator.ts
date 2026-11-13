import { DeductionType, Employee, PayrollSettings, PayslipDeduction, TaxBracket, Timesheet, totalHours } from '../models';

/** Rounds to 2 decimals, half-up (away from zero for .5). */
export function roundMoney(value: number): number {
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
}

/** Progressive income tax on a monthly gross amount. */
export function calculateIncomeTax(gross: number, brackets: TaxBracket[]): number {
  let tax = 0;
  for (const b of [...brackets].sort((a, c) => a.from - c.from)) {
    if (gross <= b.from) {
      break;
    }
    const upper = b.to === null ? gross : Math.min(gross, b.to);
    tax += (upper - b.from) * b.rate;
  }
  return roundMoney(tax);
}

export interface HoursSummary {
  regular: number;
  overtime: number;
}

/** Splits approved weekly timesheets into regular and overtime hours (overtime is hours above the weekly threshold). */
export function summarizeHours(timesheets: Pick<Timesheet, 'entries'>[], weeklyThreshold = 40): HoursSummary {
  return timesheets.reduce<HoursSummary>(
    (acc, ts) => {
      const hours = totalHours(ts);
      const overtime = hours > weeklyThreshold ? hours - weeklyThreshold : 0;
      return { regular: acc.regular + hours - overtime, overtime: acc.overtime + overtime };
    },
    { regular: 0, overtime: 0 },
  );
}

export interface PayCalculation {
  regularHours: number;
  overtimeHours: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  otherDeductions: PayslipDeduction[];
  net: number;
}

export function calculateGross(employee: Employee, hours: HoursSummary, settings: PayrollSettings): number {
  if (employee.payType === 'Salaried') {
    return roundMoney((employee.annualSalary ?? 0) / 12);
  }
  const rate = employee.hourlyRate ?? 0;
  return roundMoney(rate * hours.regular + rate * settings.overtimeMultiplier * hours.overtime);
}

export function calculatePay(
  employee: Employee,
  hours: HoursSummary,
  settings: PayrollSettings,
  deductionTypes: DeductionType[],
): PayCalculation {
  const gross = calculateGross(employee, hours, settings);
  const tax = calculateIncomeTax(gross, settings.taxBrackets);
  const social = roundMoney(gross * settings.socialRate);
  const pension = employee.pensionOptIn ? roundMoney(gross * settings.pensionRate) : 0;
  const otherDeductions: PayslipDeduction[] = (employee.deductions ?? []).map((d) => ({
    name: deductionTypes.find((t) => t.id === d.deductionTypeId)?.name ?? 'Other',
    amount: roundMoney(d.amount),
  }));
  const other = otherDeductions.reduce((s, d) => s + d.amount, 0);
  const net = roundMoney(gross - tax - social - pension - other);

  return {
    regularHours: employee.payType === 'Hourly' ? hours.regular : 0,
    overtimeHours: employee.payType === 'Hourly' ? hours.overtime : 0,
    gross,
    tax,
    social,
    pension,
    otherDeductions,
    net,
  };
}
