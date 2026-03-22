import { ICast } from './cast';
import { IEpisode } from './episode';
import { IGenre } from './genre';

export interface ISerie {
  id: number;
  uid: string;
  title: string;
  description: string;
  release_year: number;
  seasons: number;
  duration: string;
  language: string;
  rating: number;
  poster_url: string;
  cover_url: string;
  trailer_yt_id: string;
  genre?: IGenre[];
  cast?: ICast[];
  episodes?: IEpisode[];
  seasons_number?: number;
}
