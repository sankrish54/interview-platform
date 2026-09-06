import { RegisterComponent } from './register.component';
import { of, throwError } from 'rxjs';

describe('RegisterComponent', () => {
  let auth: any; let router: any; let component: RegisterComponent;
  beforeEach(() => {
    auth = { register: vi.fn(() => of({})) };
    router = { navigate: vi.fn() };
    component = new RegisterComponent(auth, router);
  });

  it('validates password confirmation and minimum length before calling auth', () => {
    component.password = 'password1'; component.confirmPassword = 'different';
    component.register();
    expect(component.error()).toBe('Passwords do not match.');
    expect(auth.register).not.toHaveBeenCalled();

    component.confirmPassword = 'short'; component.password = 'short';
    component.register();
    expect(component.error()).toBe('Password must be at least 8 characters.');
  });

  it('registers valid input and navigates, or exposes the server message', () => {
    component.fullName = 'A User'; component.email = 'a@b.test';
    component.password = 'password1'; component.confirmPassword = 'password1';
    component.register();
    expect(auth.register).toHaveBeenCalledWith('a@b.test', 'password1', 'A User');
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);

    auth.register.mockReturnValue(throwError(() => ({ error: { message: 'Email exists' } })));
    component.register();
    expect(component.error()).toBe('Email exists');
  });
});