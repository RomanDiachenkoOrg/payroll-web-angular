import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Route, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { Role } from '../models';
import { AuthService } from '../services/auth.service';
import { authGuard, roleGuard } from './auth.guard';

describe('route guards', () => {
  const authenticated = signal(false);
  const role = signal<Role | null>(null);

  const authStub = {
    isAuthenticated: authenticated,
    role,
    hasRole: (...roles: Role[]) => role() !== null && roles.includes(role()!),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authStub }],
    });
  });

  it('authGuard redirects anonymous users to /login with returnUrl', () => {
    authenticated.set(false);
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/employees' } as RouterStateSnapshot),
    ) as UrlTree;
    expect(result instanceof UrlTree).toBeTrue();
    expect(result.toString()).toBe('/login?returnUrl=%2Femployees');
  });

  it('authGuard lets signed-in users through', () => {
    authenticated.set(true);
    const result = TestBed.runInInjectionContext(() => authGuard({} as ActivatedRouteSnapshot, { url: '/' } as RouterStateSnapshot));
    expect(result).toBeTrue();
  });

  it('roleGuard blocks roles not listed in route data', () => {
    role.set('Employee');
    const route: Route = { path: 'pay-runs', data: { roles: ['Admin'] } };
    const result = TestBed.runInInjectionContext(() => roleGuard(route, [])) as UrlTree;
    expect(result.toString()).toBe('/forbidden');
  });

  it('roleGuard allows listed roles', () => {
    role.set('Manager');
    const route: Route = { path: 'reports', data: { roles: ['Admin', 'Manager'] } };
    expect(TestBed.runInInjectionContext(() => roleGuard(route, []))).toBeTrue();
  });
});
