import { Injectable } from '@angular/core';
import { APIService } from './api.service';
import { IGenre } from '../models/genre';

@Injectable({
  providedIn: 'root',
})
export class GenreService extends APIService {
  all() {
    return this.get<IGenre[]>('genres');
  }
}
