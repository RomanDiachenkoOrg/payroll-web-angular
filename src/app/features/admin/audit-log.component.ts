import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { debounceTime, startWith, tap } from 'rxjs';

import { AuditLogEntry } from '../../core/models';
import { AuditService } from '../../core/services/audit.service';

@Component({
  selector: 'app-audit-log',
  imports: [DatePipe, ReactiveFormsModule, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  templateUrl: './audit-log.component.html',
})
export class AuditLogComponent {
  readonly columns = ['timestamp', 'user', 'action', 'entity', 'details'];
  readonly entries = toSignal(inject(AuditService).list(), { initialValue: [] as AuditLogEntry[] });

  readonly users = computed(() => [...new Set(this.entries().map((e) => e.userEmail))].sort());
  readonly entities = computed(() => [...new Set(this.entries().map((e) => e.entity))].sort());

  readonly filters = inject(FormBuilder).nonNullable.group({
    user: [''],
    entity: [''],
    text: [''],
    from: [''],
    to: [''],
  });

  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);

  private readonly f = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(150),
      startWith(this.filters.getRawValue()),
      tap(() => this.pageIndex.set(0)),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  readonly filtered = computed(() => {
    const { user, entity, text, from, to } = this.f();
    const term = (text ?? '').toLowerCase();
    return this.entries().filter((e) => {
      const day = e.timestamp.slice(0, 10);
      return (
        (!user || e.userEmail === user) &&
        (!entity || e.entity === entity) &&
        (!from || day >= from) &&
        (!to || day <= to) &&
        (!term || `${e.action} ${e.details ?? ''} ${e.entityId ?? ''}`.toLowerCase().includes(term))
      );
    });
  });

  readonly page = computed(() => this.filtered().slice(this.pageIndex() * this.pageSize(), (this.pageIndex() + 1) * this.pageSize()));

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }
}
