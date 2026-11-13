import { Component, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  constructor() {
    const router = inject(Router);
    const title = inject(Title);
    const route = inject(ActivatedRoute);
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        let r = route.snapshot;
        while (r.firstChild) r = r.firstChild;
        title.setTitle(r.title ? `${r.title} · Acme Payroll` : 'Acme Payroll');
      });
  }
}
