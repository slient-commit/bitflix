import { Injectable } from '@angular/core';
import { ISerie } from '../models/serie';
import { IPage } from '../models/page';
import { APIService } from './api.service';
import { IEpisode } from '../models/episode';

@Injectable({
  providedIn: 'root',
})
export class SerieService extends APIService {
  details(id: string) {
    return this.get<ISerie>('serie/details?id=' + id);
  }

  episode(id: string) {
    return this.get<IEpisode>('serie/episode?id=' + id);
  }

  load(
    page: number,
    size: number,
    title: string | null,
    cast: string | null,
    genre_id: string | null,
    year: number | null = null
  ) {
    let query = `series?pageSize=${size}&pageNumber=${page}`;
    if (title) query += `&title=${title}`;
    if (cast) query += `&cast=${cast}`;
    if (genre_id) query += `&genre=${genre_id}`;
    if (year) query += `&year=${year}`;
    return this.get<IPage>(query);
  }
}
