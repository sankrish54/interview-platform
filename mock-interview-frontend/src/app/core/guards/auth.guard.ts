import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) return true;

  router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
  return false;
};

export const guestGuard: CanActivateFn = () => {
  const auth   = inject(AuthService);
  const router = inject(Router);

  // isAuthenticated() now checks _user signal OR localStorage token,
  // so this correctly blocks access to /auth/login when already logged in.
  if (!auth.isAuthenticated()) return true;

  router.navigate(['/dashboard']);
  return false;
};
