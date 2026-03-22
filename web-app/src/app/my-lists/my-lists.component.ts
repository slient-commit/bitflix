import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ListService } from '../services/list.service';
import { AuthService } from '../services/auth.service';
import { IList, IListItem } from '../models/user';
import { TopbarComponent } from '../topbar/topbar.component';
import { DetailModalComponent } from '../detail-modal/detail-modal.component';
import { SerieDetailModalComponent } from '../serie-detail-modal/serie-detail-modal.component';
import { MovieService } from '../services/movie.service';
import { SerieService } from '../services/serie.service';

@Component({
  selector: 'app-my-lists',
  imports: [CommonModule, FormsModule, RouterModule, TopbarComponent, DetailModalComponent, SerieDetailModalComponent],
  providers: [ListService, MovieService, SerieService],
  templateUrl: './my-lists.component.html',
  styleUrl: './my-lists.component.css',
})
export class MyListsComponent implements OnInit {
  @ViewChild('movieDetail') movieDetail!: DetailModalComponent;
  @ViewChild('serieDetail') serieDetail!: SerieDetailModalComponent;

  lists: IList[] = [];
  expandedListId: string | null = null;
  expandedItems: IListItem[] = [];
  newListName = '';
  editingListId: string | null = null;
  editingName = '';
  isLoading = false;

  constructor(
    private listService: ListService,
    private authService: AuthService,
    private movieService: MovieService,
    private serieService: SerieService
  ) {}

  ngOnInit(): void {
    this.loadLists();
  }

  loadLists() {
    this.isLoading = true;
    this.listService.getLists().subscribe({
      next: (res) => {
        this.lists = res.lists;
        this.isLoading = false;
        if (this.expandedListId) {
          this.loadItems(this.expandedListId);
        }
      },
      error: () => { this.isLoading = false; },
    });
  }

  createList() {
    const name = this.newListName.trim();
    if (!name) return;
    this.listService.createList(name).subscribe({
      next: (list) => {
        this.lists.unshift(list);
        this.newListName = '';
      },
    });
  }

  deleteList(list: IList, event: Event) {
    event.stopPropagation();
    if (!confirm(`Delete "${list.name}" and all its items?`)) return;
    this.listService.deleteList(list.uid).subscribe({
      next: () => {
        this.lists = this.lists.filter((l) => l.uid !== list.uid);
        if (this.expandedListId === list.uid) {
          this.expandedListId = null;
          this.expandedItems = [];
        }
      },
    });
  }

  startRename(list: IList, event: Event) {
    event.stopPropagation();
    this.editingListId = list.uid;
    this.editingName = list.name;
  }

  saveRename(list: IList) {
    const name = this.editingName.trim();
    if (!name || name === list.name) {
      this.editingListId = null;
      return;
    }
    this.listService.renameList(list.uid, name).subscribe({
      next: () => {
        list.name = name;
        this.editingListId = null;
      },
    });
  }

  cancelRename() {
    this.editingListId = null;
  }

  toggleList(list: IList) {
    if (this.expandedListId === list.uid) {
      this.expandedListId = null;
      this.expandedItems = [];
    } else {
      this.expandedListId = list.uid;
      this.loadItems(list.uid);
    }
  }

  loadItems(listId: string) {
    this.listService.getListItems(listId).subscribe({
      next: (res) => { this.expandedItems = res.items; },
      error: () => { this.expandedItems = []; },
    });
  }

  removeItem(item: IListItem) {
    if (!this.expandedListId) return;
    this.listService.removeFromList(this.expandedListId, item.uid).subscribe({
      next: () => {
        this.expandedItems = this.expandedItems.filter((i) => i.uid !== item.uid);
        const list = this.lists.find((l) => l.uid === this.expandedListId);
        if (list) list.item_count = Math.max(0, list.item_count - 1);
      },
    });
  }

  openItem(item: IListItem) {
    if (item.content_type === 'movie') {
      this.movieService.details(item.content_id).subscribe({
        next: (movie) => this.movieDetail.openModal(movie),
      });
    } else {
      this.serieService.details(item.content_id).subscribe({
        next: (serie) => this.serieDetail.openModal(serie),
      });
    }
  }

  capitalize(name: string) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
}
