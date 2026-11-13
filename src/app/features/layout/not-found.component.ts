import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  template: `
    <section class="empty-state">
      <mat-icon class="empty-icon">travel_explore</mat-icon>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or was moved.</p>
      <a mat-flat-button routerLink="/dashboard">Back to dashboard</a>
    </section>
  `,
})
export class NotFoundComponent {}
