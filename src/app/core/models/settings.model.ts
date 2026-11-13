export interface TaxBracket {
  from: number;
  /** Upper bound (inclusive). null means no upper bound. */
  to: number | null;
  rate: number;
}

export interface PayrollSettings {
  id: number;
  currency: string;
  taxBrackets: TaxBracket[];
  socialRate: number;
  pensionRate: number;
  overtimeMultiplier: number;
  weeklyHoursThreshold: number;
}

export interface DeductionType {
  id: number;
  code: string;
  name: string;
  defaultAmount: number;
}

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  userEmail: string;
  action: string;
  entity: string;
  entityId?: number | string | null;
  details?: string;
}

export const DEFAULT_SETTINGS: PayrollSettings = {
  id: 1,
  currency: 'USD',
  taxBrackets: [
    { from: 0, to: 1000, rate: 0 },
    { from: 1000, to: 4000, rate: 0.15 },
    { from: 4000, to: null, rate: 0.25 },
  ],
  socialRate: 0.05,
  pensionRate: 0.03,
  overtimeMultiplier: 1.5,
  weeklyHoursThreshold: 40,
};
