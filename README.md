# Acme Payroll – HR & payroll portal (Angular)

Single-page payroll and HR portal for a small company: employees and salary history, weekly
timesheets with approval, monthly pay runs (Draft → Calculated → Approved → Paid), payslips,
departments, cost reports and payroll settings.

The app runs entirely in the browser. The REST API is served by
[angular-in-memory-web-api](https://github.com/angular/in-memory-web-api), seeded on start-up;
changes persist for the lifetime of the browser tab (reload = fresh seed data).

## Tech stack

- Angular 20 (standalone components, signals, new control flow, functional guards/interceptors)
- Angular Material 20 (M3 theme), Angular CDK
- RxJS 7, reactive forms (typed)
- angular-in-memory-web-api (mock backend)
- Karma + Jasmine unit tests (ChromeHeadless)

## Prerequisites

- Node.js 20.19+, 22.12+ or 24.x
- npm 10+
- Google Chrome / Chromium (only for running the unit tests)

## Getting started

```bash
npm install
npm start
```

Open http://localhost:4200 and sign in with one of the demo accounts.

Production build: `npm run build` (output in `dist/payroll-web-angular`).

> The Angular CLI persistent build cache is disabled in `angular.json` (`cli.cache.enabled: false`);
> its native storage layer crashes on some Node 24 / Windows setups.

## Demo accounts

All accounts use the password `Passw0rd!`.

| Email                | Role     | Can do |
|----------------------|----------|--------|
| `admin@acme.test`    | Admin    | Everything |
| `manager@acme.test`  | Manager (Engineering) | Approve/reject Engineering timesheets, view employees and reports |
| `employee@acme.test` | Employee | Own profile and payslips, submit own timesheets |

## Screens / routes

| Route | Who | Description |
|-------|-----|-------------|
| `/login` | all | Sign in (validation, wrong-password message) |
| `/dashboard` | all | Headcount, last payroll, pending timesheets, next pay date, cost by department |
| `/profile` | Manager, Employee | Own profile, payslips and salary history |
| `/employees` | Admin, Manager | Search, filter by department/status, sort, paginate, CSV export, deactivate |
| `/employees/new`, `/employees/:id/edit` | Admin | Employee form (validation, unique email, deductions) |
| `/employees/:id` | Admin, Manager | Profile, payslips, salary history, add raise |
| `/timesheets` | all | Status filter, approve / reject with reason |
| `/timesheets/new`, `/timesheets/:id` | all | Weekly timesheet (Mon–Sun, 0–24 h per day), save draft, submit |
| `/pay-runs` | Admin | List and create pay runs |
| `/pay-runs/:id` | Admin | Calculate, review lines, approve, mark paid (locked), CSV export |
| `/payslips/:id` | owner, Admin | Payslip breakdown, print view, CSV |
| `/departments` | Admin | Department CRUD (cannot delete departments with active employees) |
| `/reports` | Admin, Manager | Payroll cost by department for a period range, CSV export |
| `/admin` | Admin | Tax brackets & rates, users, audit log with filters |

## Payroll rules

- Salaried: gross = annual salary / 12
- Hourly: gross = rate × regular hours + rate × 1.5 × overtime hours (overtime = hours over 40 in a week)
- Income tax (monthly gross, progressive): 0–1000 → 0 %, 1000–4000 → 15 %, above 4000 → 25 %
- Social contribution 5 %, pension 3 % when the employee opted in, plus per-employee deductions
- net = gross − tax − social − pension − other; amounts rounded half-up to cents (USD)

Rates and brackets are editable under **Settings**.

## Project structure

```
src/
  app/
    core/
      guards/         auth, role and unsaved-changes guards
      interceptors/   auth header, error handling, loading indicator
      mock-api/       in-memory backend + seed data
      models/         domain types
      payroll/        pay calculation and report aggregation
      services/       HTTP services (employees, timesheets, pay runs, ...)
      utils/          date and CSV helpers
    features/         one folder per screen (lazy loaded)
    shared/           dialogs, status chip, page header, pipes, validators
  environments/
```

## Tests

```bash
npm test          # watch mode in Chrome
npm run test:ci   # single run, headless Chrome, with coverage
```

CI (`.github/workflows/ci.yml`) builds the app and runs the headless test suite on every push and pull request.
