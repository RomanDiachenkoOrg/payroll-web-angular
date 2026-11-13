import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { LoginResponse } from '../models';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  const response: LoginResponse = {
    token: 'demo.abc',
    user: { id: 2, email: 'manager@acme.test', name: 'Marcus Reed', role: 'Manager', departmentId: 1, employeeId: 2, active: true },
  };

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('starts signed out', () => {
    expect(service.isAuthenticated()).toBeFalse();
    expect(service.role()).toBeNull();
  });

  it('stores the session after a successful login', () => {
    service.login('manager@acme.test', 'Passw0rd!').subscribe();
    const req = http.expectOne('api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'manager@acme.test', password: 'Passw0rd!' });
    req.flush(response);

    expect(service.isAuthenticated()).toBeTrue();
    expect(service.isManager()).toBeTrue();
    expect(service.hasRole('Admin', 'Manager')).toBeTrue();
    expect(service.hasRole('Admin')).toBeFalse();
    expect(JSON.parse(sessionStorage.getItem('payroll.session')!).token).toBe('demo.abc');
  });

  it('clears the session and redirects on logout', () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    service.login('manager@acme.test', 'Passw0rd!').subscribe();
    http.expectOne('api/auth/login').flush(response);

    service.logout();

    expect(service.isAuthenticated()).toBeFalse();
    expect(sessionStorage.getItem('payroll.session')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
