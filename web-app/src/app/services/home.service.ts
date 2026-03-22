import { Injectable } from '@angular/core';
import { APIService } from './api.service';
import { IMovie } from './../models/movie';
import { ISerie } from './../models/serie';

@Injectable({
  providedIn: 'root',
})
export class HomeService extends APIService {
  content() {
    return this.get<{ movies: IMovie[]; series: ISerie[] }>('home');
  }
}
