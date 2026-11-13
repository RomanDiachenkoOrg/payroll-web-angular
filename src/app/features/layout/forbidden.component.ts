import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  template: `
    <section class="empty-state">
      <mat-icon class="empty-icon">lock</mat-icon>
      <h1>Access denied</h1>
      <p>You don't have permission to view this page.</p>
      <a mat-flat-button routerLink="/dashboard">Back to dashboard</a>
    </section>
  `,
})
export class ForbiddenComponent {}
