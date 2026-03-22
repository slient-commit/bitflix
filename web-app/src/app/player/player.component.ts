import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MovieService } from '../services/movie.service';
import { SerieService } from '../services/serie.service';
import { IMovie } from '../models/movie';
import { IEpisode } from '../models/episode';
import { RouteHistoryService } from '../services/route-history.service';
import { PlayerService } from '../services/player.service';
import { AuthService } from '../services/auth.service';
import { WatchService } from '../services/watch.service';
import { PlayerResponse, VideoFile } from '../models/playerResponse';

@Component({
  selector: 'app-player',
  imports: [CommonModule, RouterModule],
  providers: [
    MovieService,
    SerieService,
    RouteHistoryService,
    PlayerService,
  ],
  templateUrl: './player.component.html',
  styleUrl: './player.component.css',
})
export class PlayerComponent implements OnInit, OnDestroy {
  @ViewChild('videoPlayer') videoPlayer!: ElementRef;

  isHidden = false;
  private timeoutId: any;
  torrentMagnet: string | null = null;
  fileName: string | null = null;
  title: string = '';
  isLoading = true;
  errorMessage: string | null = null;
  files: VideoFile[] = [];
  currentFile: string = '';

  private contentType: string = '';
  private contentId: string = '';
  private lastSavedTime: number = 0;

  constructor(
    private route: ActivatedRoute,
    private movieService: MovieService,
    private serieService: SerieService,
    private router: Router,
    private routeHistoryService: RouteHistoryService,
    private playerService: PlayerService,
    private authService: AuthService,
    private watchService: WatchService
  ) {}

  ngOnInit() {
    document.body.style.overflowY = 'hidden';
    const id = this.route.snapshot.paramMap.get('id');
    const type = this.route.snapshot.paramMap.get('type');
    this.contentId = id || '';
    this.contentType = type === 'movie' ? 'movie' : 'episode';

    if (type === 'movie') {
      this.movieService.details(id!).subscribe({
        next: (response: IMovie) => {
          const magnet = response.magnets?.hd || response.magnets?.sd || '';
          const file = response.magnets?.hd
            ? response.magnets.hd_file
            : response.magnets?.sd_file || null;
          if (!magnet) {
            this.showError('No torrent available for this movie.');
            return;
          }
          this.play(magnet, response.title, file);
        },
        error: () => {
          this.showError('Failed to load movie details.');
        },
      });
    } else if (type === 'serie') {
      this.serieService.episode(id!).subscribe({
        next: (response: IEpisode) => {
          const magnet = response.magnets?.hd || response.magnets?.sd || '';
          const file = response.magnets?.hd
            ? response.magnets.hd_file
            : response.magnets?.sd_file || null;
          if (!magnet) {
            this.showError('No torrent available for this episode.');
            return;
          }
          this.play(
            magnet,
            `Episode ${response.episode_number}: ${response.title}`,
            file
          );
        },
        error: () => {
          this.showError('Failed to load episode details.');
        },
      });
    }
    this.hideTopBar();
  }

  play(magnet: string, title: string, fileName?: string | null) {
    this.torrentMagnet = magnet;
    this.title = title;
    this.playerService.details(this.torrentMagnet, fileName || undefined).subscribe({
      next: (response: PlayerResponse) => {
        this.files = response.files || [];
        this.loadVideo(response);
      },
      error: () => {
        this.showError('Failed to start stream. The torrent may have no peers.');
      },
    });
  }

  loadVideo(response: PlayerResponse) {
    const video = this.videoPlayer.nativeElement as HTMLVideoElement;
    video.src = `${this.playerService.apiUrl}${response.videoUrl}`;
    this.currentFile = response.videoUrl;

    // Remove old tracks
    const existingTracks = video.querySelectorAll('track');
    existingTracks.forEach((t) => t.remove());

    video.load();
    video.play().catch(() => {});

    response.subtitles.forEach((subtitle) => {
      const track = document.createElement('track');
      const name = subtitle.name
        .replace('.srt', '')
        .replace('.vtt', '')
        .replace('.ass', '');
      track.kind = 'subtitles';
      track.label = name;
      track.srclang = subtitle.symbol;
      track.src = `${this.playerService.apiUrl}${subtitle.url}`;
      video.appendChild(track);
    });

    if (video.textTracks.length > 0) {
      video.textTracks[0].mode = 'showing';
    }
    this.isLoading = true;
  }

  switchFile(file: VideoFile) {
    if (file.url === this.currentFile) return;
    this.currentFile = file.url;
    this.isLoading = true;
    const video = this.videoPlayer.nativeElement as HTMLVideoElement;
    video.src = `${this.playerService.apiUrl}${file.url}`;
    video.load();
    video.play().catch(() => {});
  }

  showError(message: string) {
    this.isLoading = false;
    this.errorMessage = message;
  }

  onTimeUpdate(): void {
    if (!this.authService.isLoggedIn() || !this.contentId) return;
    const video = this.videoPlayer?.nativeElement as HTMLVideoElement;
    if (!video || !video.currentTime || !video.duration) return;

    // Throttle: save at most every 5 seconds
    if (Math.abs(video.currentTime - this.lastSavedTime) < 5) return;
    this.lastSavedTime = video.currentTime;

    this.watchService
      .saveProgress(this.contentType, this.contentId, video.currentTime, video.duration)
      .subscribe({ error: () => {} });
  }

  ngOnDestroy(): void {
    document.body.style.overflowY = '';
    // Save final progress on leave
    if (this.authService.isLoggedIn() && this.contentId && this.videoPlayer) {
      const video = this.videoPlayer.nativeElement as HTMLVideoElement;
      if (video && video.currentTime && video.duration) {
        this.watchService
          .saveProgress(this.contentType, this.contentId, video.currentTime, video.duration)
          .subscribe({ error: () => {} });
      }
    }
  }

  goBack() {
    const previousRoute = this.routeHistoryService.getPreviousRoute();
    if (previousRoute) {
      this.router.navigateByUrl(previousRoute);
    } else {
      this.router.navigate(['/']);
    }
  }

  onVideoPlaying(): void {
    this.isLoading = false;
  }

  onVideoWaiting(): void {
    this.isLoading = true;
  }

  hideTopBar(): void {
    clearTimeout(this.timeoutId);
    this.timeoutId = setTimeout(() => {
      this.isHidden = true;
    }, 3000);
  }

  showTopBar(): void {
    clearTimeout(this.timeoutId);
    this.isHidden = false;
  }

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    if (event.clientY < 50) {
      this.showTopBar();
    } else {
      this.hideTopBar();
    }
  }
}
