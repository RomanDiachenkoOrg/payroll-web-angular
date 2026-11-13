import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter, forkJoin, switchMap } from 'rxjs';

import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { Department, Employee } from '../../core/models';
import { DepartmentService } from '../../core/services/department.service';
import { EmployeeService } from '../../core/services/employee.service';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { DepartmentDialogComponent, DepartmentDialogData } from './department-dialog.component';

@Component({
  selector: 'app-department-list',
  imports: [MatTableModule, MatButtonModule, MatIconModule, MatTooltipModule, PageHeaderComponent],
  template: `
    <app-page-header title="Departments">
      <button mat-flat-button (click)="edit(null)" data-testid="add-department"><mat-icon>add</mat-icon>Add department</button>
    </app-page-header>

    @if (error()) {
      <div class="form-error panel" role="alert" data-testid="department-error">
        <mat-icon>error_outline</mat-icon><span>{{ error() }}</span>
      </div>
    }

    <div class="table-wrap">
      <table mat-table [dataSource]="rows()">
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef>Name</th>
          <td mat-cell *matCellDef="let r">
            <strong>{{ r.dep.name }}</strong>
            <div class="muted">{{ r.dep.description }}</div>
          </td>
        </ng-container>
        <ng-container matColumnDef="code">
          <th mat-header-cell *matHeaderCellDef>Code</th>
          <td mat-cell *matCellDef="let r">{{ r.dep.code }}</td>
        </ng-container>
        <ng-container matColumnDef="costCenter">
          <th mat-header-cell *matHeaderCellDef>Cost center</th>
          <td mat-cell *matCellDef="let r">{{ r.dep.costCenter }}</td>
        </ng-container>
        <ng-container matColumnDef="active">
          <th mat-header-cell *matHeaderCellDef class="num">Active</th>
          <td mat-cell *matCellDef="let r" class="num">{{ r.active }}</td>
        </ng-container>
        <ng-container matColumnDef="inactive">
          <th mat-header-cell *matHeaderCellDef class="num">Inactive</th>
          <td mat-cell *matCellDef="let r" class="num">{{ r.inactive }}</td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef><span class="cdk-visually-hidden">Actions</span></th>
          <td mat-cell *matCellDef="let r" class="num">
            <button mat-icon-button (click)="edit(r.dep)" [attr.aria-label]="'Edit ' + r.dep.name"><mat-icon>edit</mat-icon></button>
            <button mat-icon-button (click)="remove(r.dep)" [attr.aria-label]="'Delete ' + r.dep.name" matTooltip="Delete">
              <mat-icon>delete</mat-icon>
            </button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
    </div>
  `,
})
export class DepartmentListComponent {
  private readonly api = inject(DepartmentService);
  private readonly employeesApi = inject(EmployeeService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly columns = ['name', 'code', 'costCenter', 'active', 'inactive', 'actions'];
  readonly departments = signal<Department[]>([]);
  readonly employees = signal<Employee[]>([]);
  readonly error = signal<string | null>(null);

  readonly rows = computed(() =>
    this.departments().map((dep) => {
      const emps = this.employees().filter((e) => e.departmentId === dep.id);
      return { dep, active: emps.filter((e) => e.status === 'Active').length, inactive: emps.filter((e) => e.status === 'Inactive').length };
    }),
  );

  constructor() {
    this.load();
  }

  load(): void {
    forkJoin({ deps: this.api.list(), emps: this.employeesApi.list() }).subscribe(({ deps, emps }) => {
      this.departments.set(deps);
      this.employees.set(emps);
    });
  }

  edit(dep: Department | null): void {
    this.error.set(null);
    const data: DepartmentDialogData = { department: dep, existing: this.departments() };
    this.dialog
      .open(DepartmentDialogComponent, { data, width: '440px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap((value) => (dep ? this.api.update({ ...dep, ...value }) : this.api.create(value))),
      )
      .subscribe({
        next: () => {
          this.notify.success(dep ? 'Department updated.' : 'Department created.');
          this.load();
        },
        error: (err) => this.error.set(apiErrorMessage(err)),
      });
  }

  remove(dep: Department): void {
    this.error.set(null);
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { title: 'Delete department', message: `Delete the ${dep.name} department?`, confirmText: 'Delete', danger: true },
        width: '420px',
      })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.delete(dep)),
      )
      .subscribe({
        next: () => {
          this.notify.success('Department deleted.');
          this.load();
        },
        error: (err) => this.error.set(apiErrorMessage(err)),
      });
  }
}
