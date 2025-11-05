import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { RoleConst } from '../constants/app.const';
import { LocalstorageHelper } from '../helpers/localstorage.helper';
import { IWatchListModel } from '../models/watch-list.model';
import { LoginService } from './login.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // ✅ FIX 1: Use proper API URL from environment
  private apiUrl = environment.apiUrl; // This should be '/api' in development
  tradierAPI = environment.tradierAPI
  tradierClientId = environment.tradierClientId

  // ✅ FIX 2: Update path to use proxy-friendly URL
  path: string = `${this.apiUrl}/oauth/authorize?client_id=${this.tradierClientId}&scope=read,write,trade,market,stream`;

  private windowHandle: Window;
  private intervalId: any = null;
  private loopCount = 600;
  private intervalLength = 100;

  constructor(
    private _http: HttpClient, 
    private _router: Router, 
    private _localstorageHelper: LocalstorageHelper, 
    private _loginService: LoginService
  ) { }

  public get isLoggedIn() {
    return !!this.getToken;
  }

  public get userName() {
    return localStorage.getItem('app_email');
  }

  public get name() {
    return localStorage.getItem('app_name');
  }

  public get getToken() {
    return localStorage.getItem('app_access_token');
  }

  public get WatchList() {
    if (!!localStorage.getItem('app_watchlist'))
      return <IWatchListModel[]>JSON.parse(localStorage.getItem('app_watchlist'));
    return [];
  }

  login(userlogin: any) {
    // ✅ FIX 3: Use apiUrl instead of truchartsAPI
    const url: string = `${this.apiUrl}/user/login`;
    
    // ✅ FIX 4: Remove CORS headers - they don't work from client side
    let headers = new HttpHeaders()
    headers = headers.set('Content-Type', 'application/json');
    // ❌ REMOVED: headers = headers.set('Access-Control-Allow-Origin', '*');

    let options = { headers: headers };

    return this._http.post<any>(url, userlogin, options)
      .pipe(map(result => {
        if (!!result.token) {
          localStorage.setItem('app_access_token', result.token);
          localStorage.setItem('app_email', result.email);
          localStorage.setItem('app_name', result.name);
          localStorage.setItem('app_userRole', result.userRole ?? RoleConst.GeneralUser);
          localStorage.setItem('app_watchlist', JSON.stringify(result.watchList));
          this._loginService.loginStatusChanged();
        }
        return result;
      }),
        catchError((error: HttpErrorResponse) => {
          console.error('Login error:', error);
          return of({ error: error.message });
        }));
  }

  register(userlogin: any) {
    // ✅ FIX 5: Use apiUrl instead of truchartsAPI
    const url: string = `${this.apiUrl}/user/register`;
    
    // ✅ FIX 6: Remove CORS headers
    let headers = new HttpHeaders()
    headers = headers.set('Content-Type', 'application/json');
    // ❌ REMOVED: headers = headers.set('Access-Control-Allow-Origin', '*');

    let options = { headers: headers };

    return this._http.post<any>(url, userlogin, options)
      .pipe(map(result => {
        if (!!result.token) {
          localStorage.setItem('app_access_token', result.token);
          localStorage.setItem('app_email', userlogin.email);
          localStorage.setItem('app_name', userlogin.name);
          localStorage.setItem('app_userRole', result.userRole ?? RoleConst.GeneralUser);
        }
        return result;
      }),
        catchError((error: HttpErrorResponse) => {
          console.error('Registration error:', error);
          return of({ error: error.message });
        }));
  }

  changePassword(userlogin: any) {
    const url: string = `${this.apiUrl}/user/changePassword`;
    
    let headers = new HttpHeaders()
    headers = headers.set('Content-Type', 'application/json');

    let options = { headers: headers };

    userlogin.email = this.userName;

    return this._http.post<any>(url, userlogin, options)
      .pipe(map(result => {
        if (!!result.token) {
          localStorage.setItem('app_access_token', result.token);
        }
        return result;
      }),
        catchError((error: HttpErrorResponse) => {
          console.error('Change password error:', error);
          return of({ error: error.message });
        }));
  }

  logout() {
    localStorage.removeItem('app_access_token');
    localStorage.removeItem('app_email');
    localStorage.removeItem('app_watchlist');
    localStorage.removeItem('app_name');
    this._loginService.loginStatusChanged();
    
    const currentRoute = this._router.url;
    if(currentRoute == '/subscript-change' || currentRoute == '/customer-card-list'){
      this._router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
        this._router.navigate([currentRoute]);
      });
    }
    return of({ isSusscee: true });
  }

  getQueryString(field: any, url: string) {
    const windowLocationUrl = url;
    const reg = new RegExp('[?&]' + field + '=([^&#]*)', 'i');
    const string = reg.exec(windowLocationUrl);
    return string ? string[1] : null;
  }

  doAuthorization(isRegisterAction: boolean, state: string, callback: Function) {
    let loopCount = this.loopCount;
    const path = this.path + "&state=" + state;

    this.windowHandle = this.createOauthWindow(path, 'OAuth login');

    this.intervalId = window.setInterval(() => {
      if (loopCount-- < 0) {
        window.clearInterval(this.intervalId);
        this.windowHandle.close();
      } else {
        let href: string;
        try {
          href = this.windowHandle.location.href;
        } catch (e) {
          // console.log('Error:', e);
        }
        if (href != null) {
          if (href.match('code')) {
            window.clearInterval(this.intervalId);
            this.loginToTradier(this.getQueryString('code', href)).subscribe((data) => callback(data));
            this.windowHandle.close();
            if (isRegisterAction) {
              /* call signup method */
            } else {
              /* call login method */
            }
          }
        }
      }
    }, this.intervalLength);
  }

  createOauthWindow(url: string, name = 'Authorization', width = 500, height = 600, left = 0, top = 0) {
    if (url == null) {
      return null;
    }
    const options = `width=${width},height=${height},left=${left},top=${top}`;
    return window.open(url, name, options);
  }

  loginToTradier(code) {
    return this.getloginToTradier(code).pipe(map((token: any) => {
      this._localstorageHelper.setloginToTradier(token.accessToken, token.profile.profile.account.account_number);
      return token;
    }));
  }

  getloginToTradier(code) {
    let params = new HttpParams();
    params = params.set('code', code);
    // ✅ FIX 7: Use apiUrl for this call too
    return this._http.get(this.apiUrl + `/user/PostLoginToTradier`, { params });
  }
}