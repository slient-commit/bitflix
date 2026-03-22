import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy, NgZone } from '@angular/core';
import { RouterModule } from '@angular/router';
import { HomeService } from './../services/home.service';
import { MovieService } from './../services/movie.service';
import { GenreService } from './../services/genre.service';
import { IMovie } from './../models/movie';
import { ISerie } from './../models/serie';
import { IGenre } from './../models/genre';
import { IPage } from './../models/page';
import { IWatchItem } from './../models/user';
import { DetailModalComponent } from '../detail-modal/detail-modal.component';
import { SerieDetailModalComponent } from '../serie-detail-modal/serie-detail-modal.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { CardComponent } from '../card/card.component';
import { AuthService } from './../services/auth.service';
import { WatchService } from './../services/watch.service';

@Component({
  selector: 'app-home',
  imports: [
    CommonModule,
    RouterModule,
    DetailModalComponent,
    SerieDetailModalComponent,
    TopbarComponent,
    CardComponent,
  ],
  providers: [HomeService, MovieService, GenreService, WatchService],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnInit, OnDestroy {
  heroCover: string | null = null;
  heroMovie: IMovie | null = null;
  heroTrailerReady = false;
  heroMuted = true;
  isLoading = true;
  movies: IMovie[] = [];
  series: ISerie[] = [];
  genreRows: { genre: IGenre; movies: IMovie[] }[] = [];
  continueWatching: IWatchItem[] = [];
  forYouMovies: IMovie[] = [];
  forYouSeries: ISerie[] = [];

  private ytPlayer: any = null;
  private trailerTimeout: any;

  constructor(
    private homeService: HomeService,
    private movieService: MovieService,
    private genreService: GenreService,
    private authService: AuthService,
    private watchService: WatchService,
    private zone: NgZone
  ) {}

  randomIntFromInterval(min: number, max: number) {
    return Math.floor(Math.random() * (max - min + 1) + min);
  }

  getMovieGenre(movie: IMovie) {
    return movie.genre
      ?.map((obj) => {
        const name = obj.name || '';
        return name.charAt(0).toUpperCase() + name.slice(1);
      })
      .join(', ');
  }

  capitalize(name: string) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  ngOnInit(): void {
    this.homeService.content().subscribe({
      next: (response) => {
        this.movies = response.movies;
        this.series = response.series;
        if (this.movies.length > 0) {
          this.heroMovie =
            this.movies[
              this.randomIntFromInterval(0, this.movies.length - 1)
            ];
          this.heroCover = `url('${this.heroMovie.cover_url}')`;

          if (this.heroMovie.trailer_yt_id) {
            this.loadYouTubePlayer(this.heroMovie.trailer_yt_id);
          }
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching data:', err);
        this.isLoading = false;
      },
    });

    this.loadGenreRows();
    this.loadUserContent();

    this.authService.user$.subscribe((user) => {
      if (user) {
        this.loadUserContent();
      } else {
        this.continueWatching = [];
        this.forYouMovies = [];
        this.forYouSeries = [];
      }
    });
  }

  private loadUserContent() {
    if (!this.authService.isLoggedIn()) return;

    this.watchService.getContinueWatching().subscribe({
      next: (res) => { this.continueWatching = res.items || []; },
      error: () => {},
    });
    this.watchService.getForYouMovies(10).subscribe({
      next: (res) => { this.forYouMovies = res.movies || []; },
      error: () => {},
    });
    this.watchService.getForYouSeries(10).subscribe({
      next: (res) => { this.forYouSeries = res.series || []; },
      error: () => {},
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.trailerTimeout);
    if (this.ytPlayer) {
      this.ytPlayer.destroy();
    }
  }

  private loadYouTubePlayer(videoId: string) {
    const win = window as any;
    const init = () => {
      this.ytPlayer = new win.YT.Player('hero-yt-player', {
        videoId,
        playerVars: {
          autoplay: 1,
          mute: 1,
          loop: 1,
          playlist: videoId,
          controls: 0,
          showinfo: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
        },
        events: {
          onReady: () => {
            this.trailerTimeout = setTimeout(() => {
              this.zone.run(() => {
                this.heroTrailerReady = true;
              });
            }, 1500);
          },
        },
      });
    };

    if (win.YT && win.YT.Player) {
      init();
    } else {
      win.onYouTubeIframeAPIReady = init;
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(script);
    }
  }

  toggleMute() {
    if (!this.ytPlayer) return;
    if (this.heroMuted) {
      this.ytPlayer.unMute();
      this.ytPlayer.setVolume(100);
    } else {
      this.ytPlayer.mute();
    }
    this.heroMuted = !this.heroMuted;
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

  openModal(modal: any, movie: IMovie) {
    modal.openModal(movie);
  }

  openSerieModal(modal: any, serie: ISerie) {
    modal.openModal(serie);
  }
}
