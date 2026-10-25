import { Component, signal, OnInit, OnDestroy, computed } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, OnDestroy {
  readonly title = 'InterviewAI';

  /** Track current URL so isAuthPage() is always correct from the first render */
  private currentUrl = signal(window.location.pathname);
  private routerSub?: Subscription;

  /** True whenever we're on an /auth/* route — hides sidebar */
  isAuthPage = computed(() => this.currentUrl().startsWith('/auth'));

  /**
   * True for fullscreen pages that need to occupy 100vw/100vh
   * with no sidebar, no header — interview session and report pages.
   * /interview/new still shows sidebar (it's a setup form).
   */
  isFullscreenPage = computed(() => {
    const url = this.currentUrl();
    // /interview/:sessionId — but NOT /interview/new
    if (url.startsWith('/interview/') && !url.startsWith('/interview/new')) return true;
    return false;
  });

  constructor(public auth: AuthService, public router: Router) {}

  ngOnInit(): void {
    // Keep currentUrl in sync with Angular router
    this.routerSub = this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: NavigationEnd) => {
      this.currentUrl.set(e.urlAfterRedirects);
    });
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  logout(): void {
    this.auth.logout();
  }
}
