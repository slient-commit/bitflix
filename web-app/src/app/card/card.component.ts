import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IMovie } from '../models/movie';
import { ISerie } from '../models/serie';

@Component({
  selector: 'app-card',
  imports: [CommonModule],
  templateUrl: './card.component.html',
  styleUrl: './card.component.css',
})
export class CardComponent {
  @Input() item!: any;
  @Input() type: string = 'movie';
  @Input() modal!: any;
  @Input() progress: number = 0; // 0-100 percentage for continue watching

  openModal(item: any) {
    this.modal.openModal(item);
  }

  getGenre(item: any) {
    if (this.type === 'movie') return this.getMovieGenre(item);
    else return this.getSerieGenre(item);
  }

  getMovieGenre(movie: IMovie) {
    return movie.genre
      ?.map((obj) => {
        const name = obj.name || ''; // Handle missing 'name' property
        return name.charAt(0).toUpperCase() + name.slice(1); // Capitalize first letter
      })
      .join(', ');
  }

  getSerieGenre(movie: ISerie) {
    return movie.genre
      ?.map((obj) => {
        const name = obj.name || ''; // Handle missing 'name' property
        return name.charAt(0).toUpperCase() + name.slice(1); // Capitalize first letter
      })
      .join(', ');
  }
}
