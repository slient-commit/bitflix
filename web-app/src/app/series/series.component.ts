import { Component, HostListener, OnInit } from '@angular/core';
import { ISerie } from '../models/serie';
import { IPage } from '../models/page';
import { SerieService } from '../services/serie.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SerieDetailModalComponent } from '../serie-detail-modal/serie-detail-modal.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { FiltersService } from '../services/filters.service';
import { FiltersComponent } from '../filters/filters.component';
import { CardComponent } from '../card/card.component';
import { GenreService } from '../services/genre.service';
import { IGenre } from '../models/genre';
import { AuthService } from '../services/auth.service';
import { WatchService } from '../services/watch.service';

@Component({
  selector: 'app-series',
  imports: [
    CommonModule,
    RouterModule,
    SerieDetailModalComponent,
    TopbarComponent,
    FiltersComponent,
    CardComponent,
  ],
  providers: [SerieService, FiltersService, GenreService],
  templateUrl: './series.component.html',
  styleUrl: './series.component.css',
})
export class SeriesComponent implements OnInit {
  series: ISerie[] = [];
  currentPage = 1;
  pageSize = 9;
  isLoading = false;
  hasMorePosts = true;
  filters: any = {};
  genreRows: { genre: IGenre; series: ISerie[] }[] = [];
  forYouSeries: ISerie[] = [];

  constructor(
    private serieService: SerieService,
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
      else this.forYouSeries = [];
    });
  }

  loadForYou() {
    if (!this.authService.isLoggedIn()) return;
    this.watchService.getForYouSeries(10).subscribe({
      next: (res) => { this.forYouSeries = res.series || []; },
      error: () => {},
    });
  }

  loadGenreRows() {
    this.genreService.all().subscribe((genres) => {
      const selected = genres.slice(0, 5);
      selected.forEach((genre) => {
        this.serieService
          .load(1, 10, null, null, genre.id!)
          .subscribe((page: IPage) => {
            if (page.series && page.series.length > 0) {
              this.genreRows.push({ genre, series: page.series });
            }
          });
      });
    });
  }

  applyFilters() {
    this.currentPage = 1;
    this.hasMorePosts = true;
    this.isLoading = true;
    this.serieService
      .load(
        this.currentPage,
        this.pageSize,
        this.filters.title,
        this.filters.cast,
        this.filters.genre_id,
        this.filters.year
      )
      .subscribe((newPosts: IPage) => {
        this.series = newPosts.series!;
        this.currentPage++;
        this.isLoading = false;
      });
  }

  loadPosts(): void {
    if (this.isLoading || !this.hasMorePosts) return;

    this.isLoading = true;
    this.serieService
      .load(
        this.currentPage,
        this.pageSize,
        this.filters.title,
        this.filters.cast,
        this.filters.genre_id,
        this.filters.year
      )
      .subscribe((newPosts: IPage) => {
        if (newPosts.series!.length > 0) {
          this.series = [...this.series, ...newPosts.series!];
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

  openSerieModal(modal: any, serie: ISerie) {
    modal.openModal(serie);
  }

  capitalize(name: string) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
}
