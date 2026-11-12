import { Component, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
  email = '';
  password = '';
  error          = signal('');
  showPassword   = signal(false);
  sessionExpired = signal(false);  // true when redirected after token expiry

  readonly demoEmail = 'demo@interviewai.dev';
  readonly demoPassword = 'demo1234';

  constructor(
    public auth: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    // Already logged in → go to dashboard
    if (this.auth.isAuthenticated() || !!this.auth.getAccessToken()) {
      this.router.navigate(['/dashboard']);
      return;
    }
    // Show "session expired" banner when redirected by the auth interceptor
    this.sessionExpired.set(this.route.snapshot.queryParamMap.get('sessionExpired') === 'true');
  }

  login(): void {
    this.error.set('');
    this.sessionExpired.set(false);
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => this.error.set(err.error?.message || "Hmm, that email or password doesn't match. Give it another shot or click Demo Account.")
    });
  }

  loginWithDemo(): void {
    this.email = this.demoEmail;
    this.password = this.demoPassword;
    this.login();
  }
}
