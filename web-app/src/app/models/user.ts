export interface IUser {
  uid: string;
  username: string;
  genres: string[];
}

export interface IAuthResponse {
  token: string;
  user: IUser;
}

export interface IWatchItem {
  uid: string;
  content_type: 'movie' | 'episode';
  content_id: string;
  progress: number;
  duration: number;
  title: string;
  poster_url: string;
  cover_url: string;
  serie_title?: string;
  serie_id?: string;
}

export interface IList {
  uid: string;
  name: string;
  item_count: number;
  created_at: string;
}

export interface IListItem {
  uid: string;
  content_type: 'movie' | 'serie';
  content_id: string;
  added_at: string;
  title: string;
  poster_url: string;
  cover_url: string;
  rating: number;
  release_year: number;
  genre?: { name: string }[];
}
