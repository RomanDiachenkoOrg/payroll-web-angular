import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, filter, startWith, switchMap } from 'rxjs';

import { Department, Employee, fullName } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentService } from '../../core/services/department.service';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { downloadCsv, toCsv } from '../../core/utils/csv';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/components/confirm-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusChipComponent } from '../../shared/components/status-chip.component';
import { DepartmentNamePipe } from '../../shared/pipes/department-name.pipe';

type SortKey = 'name' | 'department' | 'position' | 'hireDate' | 'pay';

@Component({
  selector: 'app-employee-list',
  imports: [
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    PageHeaderComponent,
    StatusChipComponent,
    DepartmentNamePipe,
  ],
  templateUrl: './employee-list.component.html',
})
export class EmployeeListComponent {
  private readonly employeesApi = inject(EmployeeService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly columns = ['name', 'department', 'position', 'payType', 'pay', 'hireDate', 'status', 'actions'];

  readonly employees = signal<Employee[]>([]);
  readonly departments = toSignal(inject(DepartmentService).list(), { initialValue: [] as Department[] });

  readonly filters = inject(FormBuilder).nonNullable.group({
    search: [''],
    departmentId: [this.auth.isManager() ? (this.auth.user()?.departmentId ?? 0) : 0],
    status: ['Active' as 'Active' | 'Inactive' | 'All'],
  });

  private readonly filterValue = toSignal(this.filters.valueChanges.pipe(debounceTime(150), startWith(this.filters.getRawValue())), {
    initialValue: this.filters.getRawValue(),
  });

  readonly sort = signal<{ key: SortKey; dir: 'asc' | 'desc' | '' }>({ key: 'name', dir: 'asc' });
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);

  readonly filtered = computed(() => {
    const { search, departmentId, status } = this.filterValue();
    const term = (search ?? '').trim().toLowerCase();
    const deps = this.departments();
    const rows = this.employees().filter(
      (e) =>
        (!departmentId || e.departmentId === departmentId) &&
        (status === 'All' || e.status === status) &&
        (!term || `${fullName(e)} ${e.email} ${e.position}`.toLowerCase().includes(term)),
    );
    const { key, dir } = this.sort();
    if (!dir) return rows;
    const val = (e: Employee): string | number => {
      switch (key) {
        case 'name':
          return `${e.lastName} ${e.firstName}`.toLowerCase();
        case 'department':
          return deps.find((d) => d.id === e.departmentId)?.name ?? '';
        case 'position':
          return e.position.toLowerCase();
        case 'hireDate':
          return e.hireDate;
        case 'pay':
          return e.payType === 'Salaried' ? (e.annualSalary ?? 0) : (e.hourlyRate ?? 0) * 2080;
      }
    };
    const factor = dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * factor);
  });

  readonly page = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.employeesApi.list().subscribe((rows) => this.employees.set(rows));
  }

  onSort(s: Sort): void {
    this.sort.set({ key: s.active as SortKey, dir: s.direction });
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  resetFilters(): void {
    this.filters.reset();
    this.pageIndex.set(0);
  }

  open(e: Employee): void {
    this.router.navigate(['/employees', e.id]);
  }

  toggleActive(e: Employee): void {
    const deactivate = e.status === 'Active';
    const data: ConfirmDialogData = deactivate
      ? {
          title: 'Deactivate employee',
          message: `Deactivate ${fullName(e)}? They will be excluded from future pay runs.`,
          confirmText: 'Deactivate',
          danger: true,
        }
      : { title: 'Reactivate employee', message: `Reactivate ${fullName(e)}?`, confirmText: 'Reactivate' };
    this.dialog
      .open(ConfirmDialogComponent, { data, width: '420px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => (deactivate ? this.employeesApi.deactivate(e) : this.employeesApi.reactivate(e))),
      )
      .subscribe(() => {
        this.notify.success(`${fullName(e)} ${deactivate ? 'deactivated' : 'reactivated'}.`);
        this.load();
      });
  }

  exportCsv(): void {
    const deps = this.departments();
    const csv = toCsv(this.filtered(), [
      { header: 'ID', value: (e) => e.id },
      { header: 'First name', value: (e) => e.firstName },
      { header: 'Last name', value: (e) => e.lastName },
      { header: 'Email', value: (e) => e.email },
      { header: 'Department', value: (e) => deps.find((d) => d.id === e.departmentId)?.name },
      { header: 'Position', value: (e) => e.position },
      { header: 'Pay type', value: (e) => e.payType },
      { header: 'Annual salary', value: (e) => e.annualSalary ?? '' },
      { header: 'Hourly rate', value: (e) => e.hourlyRate ?? '' },
      { header: 'Hire date', value: (e) => e.hireDate },
      { header: 'Status', value: (e) => e.status },
    ]);
    downloadCsv('employees.csv', csv);
  }
}
