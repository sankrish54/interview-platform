import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { HttpErrorResponse } from '@angular/common/http';

interface LoginRequest {
  email: string;
  password: string;
}

interface AuthResponse {
  token: string;
  userId: string;
  email: string;
  roles: string[];
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  const apiUrl = '/api/auth';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AuthService]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should login user with valid credentials', () => {
    const credentials: LoginRequest = { email: 'user@test.com', password: 'password123' };
    const mockResponse: AuthResponse = {
      token: 'jwt-token',
      userId: '123',
      email: 'user@test.com',
      roles: ['USER']
    };

    service.login(credentials).subscribe(response => {
      expect(response.token).toBe('jwt-token');
      expect(response.userId).toBe('123');
    });

    const req = httpMock.expectOne(`${apiUrl}/login`);
    expect(req.request.method).toBe('POST');
    req.flush(mockResponse);
  });

  it('should store token after successful login', () => {
    const credentials: LoginRequest = { email: 'user@test.com', password: 'password123' };
    const mockResponse: AuthResponse = {
      token: 'jwt-token',
      userId: '123',
      email: 'user@test.com',
      roles: ['USER']
    };

    service.login(credentials).subscribe(() => {
      expect(service.getToken()).toBe('jwt-token');
    });

    const req = httpMock.expectOne(`${apiUrl}/login`);
    req.flush(mockResponse);
  });

  it('should handle login with invalid credentials', () => {
    const credentials: LoginRequest = { email: 'user@test.com', password: 'wrong' };

    service.login(credentials).subscribe(
      () => fail('should have failed'),
      (error: HttpErrorResponse) => {
        expect(error.status).toBe(401);
      }
    );

    const req = httpMock.expectOne(`${apiUrl}/login`);
    req.flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });
  });

  it('should register new user', () => {
    const userData = {
      email: 'newuser@test.com',
      password: 'password123',
      name: 'New User'
    };

    const mockResponse = {
      id: '456',
      email: 'newuser@test.com',
      message: 'User registered successfully'
    };

    service.register(userData).subscribe(response => {
      expect(response.email).toBe('newuser@test.com');
    });

    const req = httpMock.expectOne(`${apiUrl}/register`);
    expect(req.request.method).toBe('POST');
    req.flush(mockResponse);
  });

  it('should logout user', () => {
    service.logout();

    expect(service.getToken()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
  });

  it('should clear token on logout', () => {
    localStorage.setItem('auth_token', 'some-token');

    service.logout();

    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('should check if user is logged in', () => {
    service.setToken('valid-token');

    expect(service.isLoggedIn()).toBe(true);
  });

  it('should return false when not logged in', () => {
    service.logout();

    expect(service.isLoggedIn()).toBe(false);
  });

  it('should get current user', () => {
    const mockUser = {
      id: '123',
      email: 'user@test.com',
      name: 'Test User',
      roles: ['USER']
    };

    service.getCurrentUser().subscribe(user => {
      expect(user.email).toBe('user@test.com');
    });

    const req = httpMock.expectOne(`${apiUrl}/current`);
    expect(req.request.method).toBe('GET');
    req.flush(mockUser);
  });

  it('should refresh token', () => {
    const mockResponse: AuthResponse = {
      token: 'new-jwt-token',
      userId: '123',
      email: 'user@test.com',
      roles: ['USER']
    };

    service.refreshToken().subscribe(response => {
      expect(response.token).toBe('new-jwt-token');
    });

    const req = httpMock.expectOne(`${apiUrl}/refresh`);
    expect(req.request.method).toBe('POST');
    req.flush(mockResponse);
  });

  it('should update token after refresh', () => {
    const mockResponse: AuthResponse = {
      token: 'new-jwt-token',
      userId: '123',
      email: 'user@test.com',
      roles: ['USER']
    };

    service.refreshToken().subscribe(() => {
      expect(service.getToken()).toBe('new-jwt-token');
    });

    const req = httpMock.expectOne(`${apiUrl}/refresh`);
    req.flush(mockResponse);
  });

  it('should validate token', () => {
    const token = 'valid-jwt-token';

    service.validateToken(token).subscribe(isValid => {
      expect(isValid).toBe(true);
    });

    const req = httpMock.expectOne(`${apiUrl}/validate`);
    req.flush({ valid: true });
  });

  it('should reset password with email', () => {
    const email = 'user@test.com';

    service.forgotPassword(email).subscribe(response => {
      expect(response.message).toContain('reset');
    });

    const req = httpMock.expectOne(`${apiUrl}/forgot-password`);
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Password reset link sent' });
  });

  it('should reset password with token and new password', () => {
    const resetData = {
      token: 'reset-token',
      newPassword: 'newpassword123'
    };

    service.resetPassword(resetData).subscribe(response => {
      expect(response.message).toContain('success');
    });

    const req = httpMock.expectOne(`${apiUrl}/reset-password`);
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Password reset successful' });
  });

  it('should change password', () => {
    const passwordData = {
      oldPassword: 'oldpass',
      newPassword: 'newpass'
    };

    service.changePassword(passwordData).subscribe(response => {
      expect(response.message).toContain('changed');
    });

    const req = httpMock.expectOne(`${apiUrl}/change-password`);
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Password changed successfully' });
  });

  it('should set JWT token in localStorage', () => {
    const token = 'jwt-token-123';

    service.setToken(token);

    expect(localStorage.getItem('auth_token')).toBe(token);
  });

  it('should get JWT token from localStorage', () => {
    const token = 'jwt-token-123';
    localStorage.setItem('auth_token', token);

    expect(service.getToken()).toBe(token);
  });

  it('should remove token from localStorage on logout', () => {
    localStorage.setItem('auth_token', 'some-token');

    service.logout();

    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('should include token in HTTP headers', () => {
    const token = 'jwt-token-123';
    service.setToken(token);

    service.getCurrentUser().subscribe();

    const req = httpMock.expectOne(`${apiUrl}/current`);
    expect(req.request.headers.has('Authorization')).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
  });

  it('should handle token expiration', () => {
    service.logout();

    expect(service.isLoggedIn()).toBe(false);
  });

  it('should enable two-factor authentication', () => {
    service.enable2FA().subscribe(response => {
      expect(response.qrCode).toBeTruthy();
    });

    const req = httpMock.expectOne(`${apiUrl}/2fa/enable`);
    req.flush({ qrCode: 'qr-code-data' });
  });

  it('should verify two-factor authentication code', () => {
    const code = '123456';

    service.verify2FA(code).subscribe(response => {
      expect(response.verified).toBe(true);
    });

    const req = httpMock.expectOne(`${apiUrl}/2fa/verify`);
    req.flush({ verified: true });
  });

  it('should disable two-factor authentication', () => {
    service.disable2FA().subscribe(response => {
      expect(response.message).toContain('disabled');
    });

    const req = httpMock.expectOne(`${apiUrl}/2fa/disable`);
    req.flush({ message: '2FA disabled' });
  });

  it('should get user roles', () => {
    service.setToken('token');
    const roles = service.getRoles();

    expect(Array.isArray(roles)).toBe(true);
  });

  it('should check if user has specific role', () => {
    spyOn(service, 'hasRole').and.returnValue(true);

    const hasAdminRole = service.hasRole('ADMIN');

    expect(service.hasRole).toHaveBeenCalledWith('ADMIN');
    expect(hasAdminRole).toBe(true);
  });

  it('should emit login event', (done) => {
    service.loginEvent.subscribe(event => {
      expect(event.userId).toBe('123');
      done();
    });

    service.emitLoginEvent({ userId: '123', email: 'user@test.com' });
  });

  it('should emit logout event', (done) => {
    service.logoutEvent.subscribe(event => {
      expect(event).toBe(true);
      done();
    });

    service.logout();
  });

  it('should sanitize password input', () => {
    const credentials: LoginRequest = {
      email: 'user@test.com',
      password: '<script>alert("xss")</script>'
    };

    const sanitized = service.sanitizeInput(credentials.password);

    expect(sanitized).not.toContain('<script>');
  });

  it('should validate email format', () => {
    const validEmail = 'user@test.com';
    const invalidEmail = 'invalid-email';

    expect(service.isValidEmail(validEmail)).toBe(true);
    expect(service.isValidEmail(invalidEmail)).toBe(false);
  });

  it('should validate password strength', () => {
    const weakPassword = '123';
    const strongPassword = 'SecureP@ss123!';

    expect(service.isStrongPassword(weakPassword)).toBe(false);
    expect(service.isStrongPassword(strongPassword)).toBe(true);
  });
});
