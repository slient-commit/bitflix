import { IMagnet } from "./magnet";

export interface IEpisode {
  id: string;
  uid: string;
  serie_id: number;
  season_number: number;
  episode_number: number;
  title: string;
  air_date: Date;
  duration: string;
  synopsis: string;
  cover_url: string;
  magnets?: IMagnet;
}
