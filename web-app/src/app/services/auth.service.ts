import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap, catchError, of } from 'rxjs';
import { APIService } from './api.service';
import { IUser, IAuthResponse } from '../models/user';

@Injectable({
  providedIn: 'root',
})
export class AuthService extends APIService {
  private userSubject = new BehaviorSubject<IUser | null>(null);
  user$ = this.userSubject.asObservable();

  init() {
    const token = localStorage.getItem('auth_token');
    if (token) {
      this.get<IUser>('auth/me').pipe(
        catchError(() => {
          this.clearSession();
          return of(null);
        })
      ).subscribe((user) => {
        if (user) {
          this.userSubject.next(user);
        }
      });
    }
  }

  register(username: string, password: string, genres: string[]): Observable<IAuthResponse> {
    return this.rawPost<IAuthResponse>('auth/register', { username, password, genres }).pipe(
      tap((res) => {
        localStorage.setItem('auth_token', res.token);
        this.userSubject.next(res.user);
      })
    );
  }

  login(username: string, password: string): Observable<IAuthResponse> {
    return this.rawPost<IAuthResponse>('auth/login', { username, password }).pipe(
      tap((res) => {
        localStorage.setItem('auth_token', res.token);
        this.userSubject.next(res.user);
      })
    );
  }

  logout(): Observable<any> {
    return this.post('auth/logout', {}).pipe(
      tap(() => this.clearSession()),
      catchError(() => {
        this.clearSession();
        return of(null);
      })
    );
  }

  getUser(): IUser | null {
    return this.userSubject.value;
  }

  isLoggedIn(): boolean {
    return this.userSubject.value !== null;
  }

  private clearSession() {
    localStorage.removeItem('auth_token');
    this.userSubject.next(null);
  }

  // Raw post without error transformation so callers get the server's error body
  private rawPost<T>(endpoint: string, body: any): Observable<T> {
    return this.http.post<T>(`${this.apiUrl}/${endpoint}`, body);
  }
}
