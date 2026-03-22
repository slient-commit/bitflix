import { Injectable } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';

@Injectable({
  providedIn: 'root',
})
export class RouteHistoryService {
  private previousRoute: string | null = null;
  private currentRoute: string | null = null;

  constructor(private router: Router) {
    // Listen to navigation events
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        console.log(this.currentRoute);
        // Update previousRoute with the currentRoute before overwriting currentRoute
        this.previousRoute = this.currentRoute;
        this.currentRoute = event.url; // Store the current route
      }
    });
  }

  getPreviousRoute(): string | null {
    return this.previousRoute;
  }
}
