import { Component, signal, OnInit, computed } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  readonly title = 'InterviewAI';

  /** Track current URL so isAuthPage() is always correct from the first render */
  private currentUrl = signal(window.location.pathname);

  /** True whenever we're on an /auth/* route — hides sidebar */
  isAuthPage = computed(() => this.currentUrl().startsWith('/auth'));

  constructor(public auth: AuthService, public router: Router) {}

  ngOnInit(): void {
    // Keep currentUrl in sync with Angular router
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: NavigationEnd) => {
      this.currentUrl.set(e.urlAfterRedirects);
    });
  }

  logout(): void {
    this.auth.logout();
  }
}
