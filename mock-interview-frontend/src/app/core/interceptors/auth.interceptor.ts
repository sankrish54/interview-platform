import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

const DEMO_TOKEN = 'demo-token-offline';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth   = inject(AuthService);
  const router = inject(Router);
  const token  = auth.getAccessToken();

  // Don't attach the demo token to backend calls (it's not a valid JWT)
  const isDemo = token === DEMO_TOKEN;

  // Attach Bearer token to all requests except auth endpoints and demo mode
  const authReq = token && !isDemo
    && !req.url.includes('/auth/login')
    && !req.url.includes('/auth/register')
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // In demo mode, don't try to refresh or redirect — just propagate error
      if (isDemo) return throwError(() => error);

      // 401 = invalid/expired token, 403 = Spring Security fallback for bad JWT
      const isAuthError = (error.status === 401 || error.status === 403)
        && !req.url.includes('/auth/');

      if (isAuthError) {
        return auth.refreshToken().pipe(
          switchMap(() => {
            const newToken = auth.getAccessToken();
            const retryReq = req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } });
            return next(retryReq);
          }),
          catchError(refreshError => {
            // Both tokens expired — clear local state and redirect with a clear message.
            console.warn('[AuthInterceptor] Session expired — redirecting to login.');
            localStorage.removeItem('mip_access_token');
            localStorage.removeItem('mip_refresh_token');
            localStorage.removeItem('mip_user');
            router.navigate(['/auth/login'], { queryParams: { sessionExpired: 'true' } });
            return throwError(() => refreshError);
          })
        );
      }
      return throwError(() => error);
    })
  );
};
