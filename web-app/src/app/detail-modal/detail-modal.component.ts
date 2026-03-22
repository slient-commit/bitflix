import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild } from '@angular/core';
import { IMovie } from '../models/movie';
import { RouterModule } from '@angular/router';
import { MovieService } from '../services/movie.service';
import { DomSanitizer } from '@angular/platform-browser';
import { AuthService } from '../services/auth.service';
import { ListService } from '../services/list.service';
import { IList } from '../models/user';

@Component({
  selector: 'app-detail-modal',
  imports: [CommonModule, RouterModule],
  providers: [MovieService, ListService],
  templateUrl: './detail-modal.component.html',
  styleUrl: './detail-modal.component.css',
})
export class DetailModalComponent {
  movie!: IMovie;
  @ViewChild('ytFrame') ytFrame!: ElementRef;

  constructor(
    private movieService: MovieService,
    private sanitizer: DomSanitizer,
    private authService: AuthService,
    private listService: ListService
  ) {}

  visible = false;
  isLoggedIn = false;
  showListDropdown = false;
  userLists: IList[] = [];
  addedToast: string | null = null;

  getMovieGenre() {
    return (
      this.movie.genre
        ?.map((obj) => obj.name || '')
        .filter(Boolean)
        .join(', ') || ''
    );
  }

  getTrailerUrl() {
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${this.movie.trailer_yt_id}?autoplay=1&controls=0&loop=0&mute=0&rel=0&modestbranding=0`
    );
  }

  openModal(movie: IMovie) {
    this.movie = movie;
    this.visible = true;
    this.showListDropdown = false;
    this.addedToast = null;
    this.isLoggedIn = this.authService.isLoggedIn();
    this.movieService.details(movie.uid).subscribe({
      next: (response) => {
        this.movie = response;
      },
      error: (err) => {
        console.error('Error fetching movie details:', err);
      },
    });
  }

  closeModal() {
    this.visible = false;
    this.showListDropdown = false;
  }

  toggleListDropdown() {
    this.showListDropdown = !this.showListDropdown;
    if (this.showListDropdown) {
      this.listService.getLists().subscribe({
        next: (res) => { this.userLists = res.lists; },
      });
    }
  }

  addToList(list: IList) {
    this.listService.addToList(list.uid, 'movie', this.movie.uid).subscribe({
      next: () => {
        this.addedToast = list.name;
        this.showListDropdown = false;
        setTimeout(() => { this.addedToast = null; }, 2000);
      },
    });
  }
}
