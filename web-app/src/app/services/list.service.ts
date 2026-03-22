import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIService } from './api.service';
import { IList, IListItem } from '../models/user';

@Injectable({
  providedIn: 'root',
})
export class ListService extends APIService {
  getLists(): Observable<{ lists: IList[] }> {
    return this.get<{ lists: IList[] }>('lists');
  }

  createList(name: string): Observable<IList> {
    return this.post<IList>('lists', { name });
  }

  renameList(id: string, name: string): Observable<any> {
    return this.put('lists/' + id, { name });
  }

  deleteList(id: string): Observable<any> {
    return this.delete('lists/' + id);
  }

  getListItems(id: string): Observable<{ list: IList; items: IListItem[] }> {
    return this.get<{ list: IList; items: IListItem[] }>('lists/' + id + '/items');
  }

  addToList(listId: string, content_type: string, content_id: string): Observable<any> {
    return this.post('lists/' + listId + '/items', { content_type, content_id });
  }

  removeFromList(listId: string, itemId: string): Observable<any> {
    return this.delete('lists/' + listId + '/items/' + itemId);
  }
}
