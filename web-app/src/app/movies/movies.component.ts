import { Component, HostListener, OnInit } from '@angular/core';
import { IMovie } from '../models/movie';
import { MovieService } from '../services/movie.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { DetailModalComponent } from '../detail-modal/detail-modal.component';
import { IPage } from '../models/page';
import { TopbarComponent } from '../topbar/topbar.component';
import { FiltersService } from '../services/filters.service';
import { FiltersComponent } from '../filters/filters.component';
import { CardComponent } from '../card/card.component';
import { GenreService } from '../services/genre.service';
import { IGenre } from '../models/genre';
import { AuthService } from '../services/auth.service';
import { WatchService } from '../services/watch.service';

@Component({
  selector: 'app-movies',
  imports: [
    CommonModule,
    RouterModule,
    DetailModalComponent,
    TopbarComponent,
    FiltersComponent,
    CardComponent,
  ],
  providers: [MovieService, FiltersService, GenreService],
  templateUrl: './movies.component.html',
  styleUrl: './movies.component.css',
})
export class MoviesComponent implements OnInit {
  movies: IMovie[] = [];
  currentPage = 1;
  pageSize = 9;
  isLoading = false;
  hasMorePosts = true;
  filters: any = {};
  genreRows: { genre: IGenre; movies: IMovie[] }[] = [];
  forYouMovies: IMovie[] = [];

  constructor(
    private movieService: MovieService,
    private filterService: FiltersService,
    private genreService: GenreService,
    private authService: AuthService,
    private watchService: WatchService
  ) {}

  ngOnInit(): void {
    this.filterService.filters$.subscribe((filters) => {
      this.filters = filters;
      this.applyFilters();
    });
    this.loadGenreRows();
    this.loadForYou();

    this.authService.user$.subscribe((user) => {
      if (user) this.loadForYou();
      else this.forYouMovies = [];
    });
  }

  loadForYou() {
    if (!this.authService.isLoggedIn()) return;
    this.watchService.getForYouMovies(10).subscribe({
      next: (res) => { this.forYouMovies = res.movies || []; },
      error: () => {},
    });
  }

  loadGenreRows() {
    this.genreService.all().subscribe((genres) => {
      const selected = genres.slice(0, 5);
      selected.forEach((genre) => {
        this.movieService
          .load(1, 10, null, null, genre.id!)
          .subscribe((page: IPage) => {
            if (page.movies && page.movies.length > 0) {
              this.genreRows.push({ genre, movies: page.movies });
            }
          });
      });
    });
  }

  applyFilters() {
    this.currentPage = 1;
    this.hasMorePosts = true;
    this.isLoading = true;
    this.movieService
      .load(
        this.currentPage,
        this.pageSize,
        this.filters.title,
        this.filters.cast,
        this.filters.genre_id,
        this.filters.year
      )
      .subscribe((newPosts: IPage) => {
        this.movies = newPosts.movies!;
        this.currentPage++;
        this.isLoading = false;
      });
  }

  loadPosts(): void {
    if (this.isLoading || !this.hasMorePosts) return;

    this.isLoading = true;
    this.movieService
      .load(
        this.currentPage,
        this.pageSize,
        this.filters.title,
        this.filters.cast,
        this.filters.genre_id,
        this.filters.year
      )
      .subscribe((newPosts: IPage) => {
        if (newPosts.movies!.length > 0) {
          this.movies = [...this.movies, ...newPosts.movies!];
          this.currentPage++;
        } else {
          this.hasMorePosts = false;
        }
        this.isLoading = false;
      });
  }

  @HostListener('window:scroll', [])
  onScroll(): void {
    const isBottom =
      window.innerHeight + document.documentElement.scrollTop >=
      document.documentElement.offsetHeight - 100;

    if (isBottom) {
      this.loadPosts();
    }
  }

  openModal(modal: any, movie: IMovie) {
    modal.openModal(movie);
  }

  capitalize(name: string) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
}
