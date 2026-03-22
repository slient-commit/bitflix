import { CommonModule } from '@angular/common';
import { Component, ViewChild } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuthModalComponent } from '../auth-modal/auth-modal.component';
import { IUser } from '../models/user';

@Component({
  selector: 'app-topbar',
  imports: [CommonModule, RouterModule, AuthModalComponent],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
})
export class TopbarComponent {
  @ViewChild('authModal') authModal!: AuthModalComponent;
  user: IUser | null = null;
  showDropdown = false;

  constructor(private authService: AuthService) {
    this.authService.user$.subscribe((user) => {
      this.user = user;
    });
  }

  openAuth() {
    this.authModal.open('login');
  }

  toggleDropdown() {
    this.showDropdown = !this.showDropdown;
  }

  logout() {
    this.showDropdown = false;
    this.authService.logout().subscribe();
  }
}
