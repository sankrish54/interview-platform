import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';

// EAGER — no lazy loading, avoids chunk-loading failures
export const AUTH_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    component: LoginComponent,
    title: 'Login — InterviewAI'
  },
  {
    path: 'register',
    component: RegisterComponent,
    title: 'Register — InterviewAI'
  }
];
