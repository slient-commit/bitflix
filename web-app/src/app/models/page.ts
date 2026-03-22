import { IMovie } from "./movie";
import { ISerie } from "./serie";

export interface IPage {
  pageSize: number;
  pageNumber: number;
  total: number;
  movies?: IMovie[];
  series?: ISerie[];
}
