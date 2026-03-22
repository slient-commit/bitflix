import { Component, OnInit } from '@angular/core';
import { FiltersService } from '../services/filters.service';
import { FormsModule } from '@angular/forms';
import { GenreService } from '../services/genre.service';
import { IGenre } from '../models/genre';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-filters',
  imports: [FormsModule, CommonModule],
  providers: [GenreService],
  templateUrl: './filters.component.html',
  styleUrl: './filters.component.css',
})
export class FiltersComponent implements OnInit {
  title!: string;
  genre_id!: string;
  cast_name!: string;
  year!: number | null;
  genres: IGenre[] = [];

  constructor(
    private filterService: FiltersService,
    private genreService: GenreService
  ) {}

  ngOnInit(): void {
    this.genreService.all().subscribe({
      next: (response) => {
        this.genres = response;
      },
      error: (err) => {
        console.error(err);
      },
    });
  }

  firstUpperCase(name: string) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  applyFilters(): void {
    this.filterService.updateFilters({
      title: this.title,
      genre_id: this.genre_id,
      cast: this.cast_name,
      year: this.year || null,
    });
  }
}
