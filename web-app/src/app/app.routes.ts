import { Routes } from '@angular/router';
import { PlayerComponent } from './player/player.component';
import { HomeComponent } from './home/home.component';
import { MoviesComponent } from './movies/movies.component';
import { SeriesComponent } from './series/series.component';
import { MyListsComponent } from './my-lists/my-lists.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'play/:type/:id', component: PlayerComponent },
  { path: 'movies', component: MoviesComponent },
  { path: 'series', component: SeriesComponent },
  { path: 'my-lists', component: MyListsComponent },
];
