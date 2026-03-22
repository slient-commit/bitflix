import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { GenreService } from '../services/genre.service';
import { IGenre } from '../models/genre';

@Component({
  selector: 'app-auth-modal',
  imports: [CommonModule, FormsModule],
  providers: [GenreService],
  templateUrl: './auth-modal.component.html',
  styleUrl: './auth-modal.component.css',
})
export class AuthModalComponent implements OnInit {
  visible = false;
  mode: 'login' | 'register' = 'login';
  username = '';
  password = '';
  confirmPassword = '';
  selectedGenres: string[] = [];
  genres: IGenre[] = [];
  error = '';
  loading = false;

  constructor(
    private authService: AuthService,
    private genreService: GenreService
  ) {}

  ngOnInit() {
    this.genreService.all().subscribe((genres) => {
      this.genres = genres;
    });
  }

  open(mode: 'login' | 'register' = 'login') {
    this.mode = mode;
    this.visible = true;
    this.error = '';
    this.username = '';
    this.password = '';
    this.confirmPassword = '';
    this.selectedGenres = [];
  }

  close() {
    this.visible = false;
  }

  toggleGenre(genreId: string) {
    const idx = this.selectedGenres.indexOf(genreId);
    if (idx >= 0) {
      this.selectedGenres.splice(idx, 1);
    } else if (this.selectedGenres.length < 5) {
      this.selectedGenres.push(genreId);
    }
  }

  isGenreSelected(genreId: string): boolean {
    return this.selectedGenres.includes(genreId);
  }

  submit() {
    this.error = '';

    if (!this.username.trim() || !this.password) {
      this.error = 'Username and password are required.';
      return;
    }

    if (this.mode === 'register') {
      if (this.username.trim().length < 3) {
        this.error = 'Username must be at least 3 characters.';
        return;
      }
      if (this.password.length < 6) {
        this.error = 'Password must be at least 6 characters.';
        return;
      }
      if (this.password !== this.confirmPassword) {
        this.error = 'Passwords do not match.';
        return;
      }

      this.loading = true;
      this.authService
        .register(this.username.trim(), this.password, this.selectedGenres)
        .subscribe({
          next: () => {
            this.loading = false;
            this.close();
          },
          error: (err) => {
            this.loading = false;
            this.error = err?.error?.error || 'Registration failed.';
          },
        });
    } else {
      this.loading = true;
      this.authService.login(this.username.trim(), this.password).subscribe({
        next: () => {
          this.loading = false;
          this.close();
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.error?.error || 'Login failed.';
        },
      });
    }
  }
}
