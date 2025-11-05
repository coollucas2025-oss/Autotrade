import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class TradierService {
  private baseUrl = 'https://localhost:5001/api/tradier';

  constructor(private http: HttpClient) {}

  getLoginUrl(): Observable<any> {
    return this.http.get(`${this.baseUrl}/login`);
  }

  autoTrade(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/autotrade`, data);
  }
}
