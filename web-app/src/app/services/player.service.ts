import { Injectable } from '@angular/core';
import { APIService } from './api.service';
import { PlayerResponse } from '../models/playerResponse';

@Injectable({
  providedIn: 'root',
})
export class PlayerService extends APIService {
  details(torrentId: string, fileName?: string) {
    let url = 'stream?torrent=' + encodeURIComponent(torrentId);
    if (fileName) {
      url += '&file=' + encodeURIComponent(fileName);
    }
    return this.get<PlayerResponse>(url);
  }
}
