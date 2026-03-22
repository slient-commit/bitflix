import { Injectable } from '@angular/core';
import { APIService } from './api.service';
import { IMovie } from './../models/movie';
import { IPage } from '../models/page';

@Injectable({
  providedIn: 'root',
})
export class MovieService extends APIService {
  details(id: string) {
    return this.get<IMovie>('movie/details?id=' + id);
  }

  load(
    page: number,
    size: number,
    title: string | null,
    cast: string | null,
    genre_id: string | null,
    year: number | null = null
  ) {
    let query = `movies?pageSize=${size}&pageNumber=${page}`;
    if (title) query += `&title=${title}`;
    if (cast) query += `&cast=${cast}`;
    if (genre_id) query += `&genre=${genre_id}`;
    if (year) query += `&year=${year}`;
    return this.get<IPage>(query);
  }
}
