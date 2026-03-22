import { ICast } from "./cast";
import { IGenre } from "./genre";
import { IMagnet } from "./magnet";

export interface IMovie {
  id: number;
  title: string;
  uid: string;
  description: string;
  release_year: number;
  duration: string;
  language: string;
  rating: number;
  poster_url: string;
  cover_url: string;
  trailer_yt_id: string;
  genre?: IGenre[];
  cast?: ICast[];
  magnets?: IMagnet;
}
