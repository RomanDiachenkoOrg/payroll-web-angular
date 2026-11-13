import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';

import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { AuditLogComponent } from './audit-log.component';
import { TaxSettingsComponent } from './tax-settings.component';
import { UserListComponent } from './user-list.component';

@Component({
  selector: 'app-admin-settings',
  imports: [MatTabsModule, PageHeaderComponent, TaxSettingsComponent, UserListComponent, AuditLogComponent],
  template: `
    <app-page-header title="Settings" subtitle="Payroll configuration, users and audit trail" />
    <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false">
      <mat-tab label="Tax & rates"><div class="tab-pad"><app-tax-settings /></div></mat-tab>
      <mat-tab label="Users"><div class="tab-pad"><app-user-list /></div></mat-tab>
      <mat-tab label="Audit log"><div class="tab-pad"><app-audit-log /></div></mat-tab>
    </mat-tab-group>
  `,
  styles: `
    .tab-pad {
      padding-top: 16px;
    }
  `,
})
export class AdminSettingsComponent {}
