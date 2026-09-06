import { Component, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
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
  error = signal('');
  showPassword = signal(false);

  readonly demoEmail = 'demo@interviewai.dev';
  readonly demoPassword = 'demo1234';

  constructor(public auth: AuthService, private router: Router) {}

  ngOnInit(): void {
    // Already logged in → go to dashboard
    if (this.auth.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  login(): void {
    this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => this.error.set(err.error?.message || 'Invalid credentials. Please try again.')
    });
  }

  loginWithDemo(): void {
    this.email = this.demoEmail;
    this.password = this.demoPassword;
    this.login();
  }
}
