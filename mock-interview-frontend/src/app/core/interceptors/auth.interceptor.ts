import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

const DEMO_TOKEN = 'demo-token-offline';
const REFRESH_FAILED = '__REFRESH_FAILED__';

// Shared state across interceptor invocations for refresh token concurrency control
let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

/**
 * Endpoints that are optional background enhancements during an active interview session.
 * Errors on these endpoints must NEVER kick the user out of an active interview to login.
 */
function isBackgroundInterviewCall(url: string): boolean {
  return (
    url.includes('/scoring/pdf/session-questions') ||
    url.includes('/scoring/generate-questions') ||
    url.includes('/scoring/chat') ||
    url.includes('/timer')
  );
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth   = inject(AuthService);
  const router = inject(Router);
  const token  = auth.getAccessToken();

  // Don't attach the demo token to backend calls (it's not a valid JWT)
  const isDemo = token === DEMO_TOKEN;

  // Endpoints that should NOT have the current Authorization header attached
  const isNoAuthHeaderEndpoint =
    req.url.includes('/auth/login') ||
    req.url.includes('/auth/register') ||
    req.url.includes('/auth/refresh') ||
    req.url.includes('/auth/logout');

  // Attach Bearer token to all requests except auth endpoints and demo mode
  const authReq = token && !isDemo && !isNoAuthHeaderEndpoint
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // In demo mode or any auth service endpoint (/api/auth/*), propagate error directly
      // Never trigger refresh loops or logout redirects for auth requests
      if (isDemo || req.url.includes('/auth/')) {
        return throwError(() => error);
      }

      // ONLY 401 represents an expired/invalid token.
      // 403 represents Forbidden/permission denial — NEVER treat 403 as "Session expired".
      if (error.status === 401) {
        // If the error occurred on a background/optional call while an interview is active,
        // do NOT abort the interview session or force-redirect to login.
        if (isBackgroundInterviewCall(req.url)) {
          console.warn('[AuthInterceptor] Background interview call 401 — suppressing session termination:', req.url);
          return throwError(() => error);
        }

        // Concurrency-controlled token refresh
        if (!isRefreshing) {
          isRefreshing = true;
          refreshTokenSubject.next(null);

          return auth.refreshToken().pipe(
            switchMap((res) => {
              isRefreshing = false;
              const newToken = res?.data?.accessToken || auth.getAccessToken();
              refreshTokenSubject.next(newToken);
              const retryReq = req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } });
              return next(retryReq);
            }),
            catchError((refreshError) => {
              isRefreshing = false;
              refreshTokenSubject.next(REFRESH_FAILED);

              // Don't redirect if candidate is in the interview flow (setup or active session)
              if (router.url.includes('/interview')) {
                console.warn('[AuthInterceptor] Refresh failed inside interview flow — staying on page.');
                return throwError(() => refreshError);
              }

              console.warn('[AuthInterceptor] Session expired — redirecting to login.');
              auth.logoutLocal();
              router.navigate(['/auth/login'], { queryParams: { sessionExpired: 'true' } });
              return throwError(() => refreshError);
            })
          );
        } else {
          // Another request is already refreshing the token — queue this request until refresh finishes
          return refreshTokenSubject.pipe(
            filter((newToken) => newToken !== null),
            take(1),
            switchMap((newToken) => {
              if (newToken === REFRESH_FAILED) {
                return throwError(() => error);
              }
              const retryReq = req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } });
              return next(retryReq);
            })
          );
        }
      }

      return throwError(() => error);
    })
  );
};
