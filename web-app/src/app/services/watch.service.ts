import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIService } from './api.service';
import { IWatchItem } from '../models/user';

@Injectable({
  providedIn: 'root',
})
export class WatchService extends APIService {
  saveProgress(
    content_type: string,
    content_id: string,
    progress: number,
    duration: number
  ): Observable<any> {
    return this.post('watch/progress', {
      content_type,
      content_id,
      progress,
      duration,
    });
  }

  getContinueWatching(): Observable<{ items: IWatchItem[] }> {
    return this.get<{ items: IWatchItem[] }>('watch/continue');
  }

  getForYouMovies(limit = 10): Observable<{ movies: any[] }> {
    return this.get<{ movies: any[] }>(`for-you/movies?limit=${limit}`);
  }

  getForYouSeries(limit = 10): Observable<{ series: any[] }> {
    return this.get<{ series: any[] }>(`for-you/series?limit=${limit}`);
  }
}
