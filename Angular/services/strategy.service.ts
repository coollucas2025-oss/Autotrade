import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StrategyService {
  private base = `${environment.apiUrl}/strategy`;

  constructor(private http: HttpClient) {}

  create(dto: any): Observable<any> { return this.http.post(`${this.base}/create`, dto); }
  list(userId: number) { return this.http.get(`${this.base}/list/${userId}`); }
  setStatus(configId: number, status: boolean) { return this.http.post(`${this.base}/set-status/${configId}?status=${status}`, {}); }
}
