import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { ISerie } from '../models/serie';
import { SerieService } from '../services/serie.service';
import { IEpisode } from '../models/episode';
import { AuthService } from '../services/auth.service';
import { ListService } from '../services/list.service';
import { IList } from '../models/user';

@Component({
  selector: 'app-serie-detail-modal',
  imports: [CommonModule, RouterModule],
  providers: [SerieService, ListService],
  templateUrl: './serie-detail-modal.component.html',
  styleUrl: './serie-detail-modal.component.css',
})
export class SerieDetailModalComponent {
  serie!: ISerie;
  season_episodes: IEpisode[] = [];

  constructor(
    private serieService: SerieService,
    private sanitizer: DomSanitizer,
    private authService: AuthService,
    private listService: ListService
  ) {}

  visible = false;
  isLoggedIn = false;
  showListDropdown = false;
  userLists: IList[] = [];
  addedToast: string | null = null;

  getSeasonRange(): number[] {
    return Array.from(
      { length: this.serie.seasons_number || 1 },
      (_, i) => i + 1
    );
  }

  getSerieGenre() {
    return (
      this.serie.genre
        ?.map((obj) => obj.name || '')
        .filter(Boolean)
        .join(', ') || ''
    );
  }

  getTrailerUrl() {
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${this.serie.trailer_yt_id}?autoplay=1&controls=0&loop=0&mute=0&rel=0&modestbranding=0`
    );
  }

  getSeasonEpisodes(season: number) {
    this.season_episodes = (
      this.serie.episodes?.filter((p) => p.season_number === season) || []
    ).sort((a, b) => a.episode_number - b.episode_number);
  }

  getEpisodeCover(episode: IEpisode): string {
    return episode.cover_url || this.serie.cover_url || '';
  }

  getEpisodeTitle(episode: IEpisode): string {
    // If title is just "S01E01" format, show "Episode X" instead
    if (/^S\d{1,2}E\d{1,2}$/i.test(episode.title)) {
      return `Episode ${episode.episode_number}`;
    }
    return episode.title;
  }

  selectSeasonValueChange($event: Event) {
    this.getSeasonEpisodes(
      parseInt(($event.target! as HTMLSelectElement).value)
    );
  }

  isHd() {
    return !!this.serie.episodes?.[0]?.magnets?.hd;
  }

  openModal(serie: ISerie) {
    this.serie = serie;
    this.visible = true;
    this.showListDropdown = false;
    this.addedToast = null;
    this.isLoggedIn = this.authService.isLoggedIn();
    this.serieService.details(serie.uid).subscribe({
      next: (response) => {
        this.serie = response;
        this.getSeasonEpisodes(response.seasons_number! >= 1 ? 1 : 0);
      },
      error: (err) => {
        console.error('Error fetching serie details:', err);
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
    this.listService.addToList(list.uid, 'serie', this.serie.uid).subscribe({
      next: () => {
        this.addedToast = list.name;
        this.showListDropdown = false;
        setTimeout(() => { this.addedToast = null; }, 2000);
      },
    });
  }
}
