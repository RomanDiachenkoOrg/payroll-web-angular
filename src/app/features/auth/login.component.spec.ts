import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['login']);
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideNoopAnimations(), { provide: AuthService, useValue: auth }],
    }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
  });

  function submit(email: string, password: string): void {
    fixture.componentInstance.form.setValue({ email, password });
    fixture.debugElement.query(By.css('form')).triggerEventHandler('ngSubmit');
    fixture.detectChanges();
  }

  it('shows validation errors and does not call the API for an empty form', () => {
    submit('', '');
    expect(auth.login).not.toHaveBeenCalled();
    const errors = fixture.nativeElement.querySelectorAll('mat-error');
    expect(errors.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Email is required.');
  });

  it('rejects a malformed email', () => {
    submit('admin@', 'Passw0rd!');
    expect(auth.login).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Enter a valid email address.');
  });

  it('shows a message for wrong credentials', () => {
    auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    submit('admin@acme.test', 'wrong-pass');
    const alert = fixture.nativeElement.querySelector('[data-testid="login-error"]');
    expect(alert.textContent).toContain('Invalid email or password.');
  });

  it('navigates to the dashboard after login', () => {
    const router = TestBed.inject(Router);
    const nav = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    auth.login.and.returnValue(of({ token: 't', user: {} as never }));
    submit('admin@acme.test', 'Passw0rd!');
    expect(auth.login).toHaveBeenCalledWith('admin@acme.test', 'Passw0rd!');
    expect(nav).toHaveBeenCalledWith('/dashboard');
  });
});
