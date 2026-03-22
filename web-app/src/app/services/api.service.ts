import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class APIService {
  apiUrl = window.location.port === '4200'
    ? 'http://localhost:3000'  // Angular dev server → backend on port 3000
    : window.location.origin;  // Served by Express (Electron or production)

  constructor(protected http: HttpClient) {}

  /**
   * Generic GET request method
   * @param endpoint - The specific API endpoint
   * @param params - Optional query parameters
   */
  get<T>(endpoint: string, params?: HttpParams): Observable<T> {
    return this.http
      .get<T>(`${this.apiUrl}/${endpoint}`, { params })
      .pipe(catchError(this.handleError));
  }

  /**
   * Generic POST request method
   * @param endpoint - The specific API endpoint
   * @param body - The data to send in the request body
   */
  post<T>(endpoint: string, body: any): Observable<T> {
    return this.http
      .post<T>(`${this.apiUrl}/${endpoint}`, body)
      .pipe(catchError(this.handleError));
  }

  /**
   * Generic PUT request method
   * @param endpoint - The specific API endpoint
   * @param body - The data to send in the request body
   */
  put<T>(endpoint: string, body: any): Observable<T> {
    return this.http
      .put<T>(`${this.apiUrl}/${endpoint}`, body)
      .pipe(catchError(this.handleError));
  }

  /**
   * Generic DELETE request method
   * @param endpoint - The specific API endpoint
   */
  delete<T>(endpoint: string): Observable<T> {
    return this.http
      .delete<T>(`${this.apiUrl}/${endpoint}`)
      .pipe(catchError(this.handleError));
  }

  /**
   * Handle HTTP errors
   */
  private handleError(error: any) {
    console.error('An error occurred:', error);
    return throwError(
      () => new Error('Something went wrong; please try again later.')
    );
  }
}
