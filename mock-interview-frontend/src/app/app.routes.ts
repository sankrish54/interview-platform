import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';

export const routes: Routes = [
  { path: '', redirectTo: '/auth/login', pathMatch: 'full' },

  // Auth — eagerly loaded, always accessible
  {
    path: 'auth',
    children: AUTH_ROUTES
  },

  // Protected routes — lazy loaded after login
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
    title: 'Dashboard — InterviewAI'
  },
  {
    path: 'interview',
    canActivate: [authGuard],
    children: [
      {
        path: 'new',
        loadComponent: () => import('./features/interview/interview-setup.component').then(m => m.InterviewSetupComponent),
        title: 'New Interview — InterviewAI'
      },
      {
        path: ':sessionId',
        loadComponent: () => import('./features/interview/interview-session.component').then(m => m.InterviewSessionComponent),
        title: 'Interview Session — InterviewAI'
      }
    ]
  },
  {
    path: 'report/:sessionId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/report/report.component').then(m => m.ReportComponent),
    title: 'Interview Report — InterviewAI'
  },
  {
    path: 'admin/pdf-upload',
    canActivate: [authGuard],
    loadComponent: () => import('./features/admin/pdf-upload.component').then(m => m.PdfUploadComponent),
    title: 'Question Bank — InterviewAI'
  },
  { path: '**', redirectTo: '/auth/login' }
];
