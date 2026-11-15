import { LoginComponent } from './login.component';
import { of, throwError } from 'rxjs';

describe('LoginComponent', () => {
  let auth: any;
  let router: any;
  let route: any;
  let component: LoginComponent;
  beforeEach(() => {
    auth = { isAuthenticated: vi.fn(() => false), login: vi.fn(() => of({})) };
    router = { navigate: vi.fn() };
    route = { snapshot: { queryParams: {} } };
    component = new LoginComponent(auth, router, route);
  });

  it('redirects authenticated users during initialization', () => {
    auth.isAuthenticated.mockReturnValue(true);
    component.ngOnInit();
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('logs in and reports backend errors', () => {
    component.email = 'a@b.test'; component.password = 'secret';
    component.login();
    expect(auth.login).toHaveBeenCalledWith('a@b.test', 'secret');
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);

    auth.login.mockReturnValue(throwError(() => ({ error: { message: 'Bad credentials' } })));
    component.login();
    expect(component.error()).toBe('Bad credentials');
  });

  it('fills demo credentials and delegates to login', () => {
    component.loginWithDemo();
    expect(component.email).toBe('demo@interviewai.dev');
    expect(component.password).toBe('demo1234');
    expect(auth.login).toHaveBeenCalledWith(component.demoEmail, component.demoPassword);
  });
});