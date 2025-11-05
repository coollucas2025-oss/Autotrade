import { Component, EventEmitter, OnInit, Output, Inject, ViewChild, Input, OnDestroy } from "@angular/core";
import { Observable, of, Subscription } from "rxjs";
import { MatDialog } from '@angular/material/dialog';
import { DOCUMENT } from '@angular/common';
import { Router } from "@angular/router";
import { ToastrService } from "ngx-toastr";
import { AutoComplete } from 'primeng/autocomplete';

// Services
import { AuthService } from "src/app/core/services/auth.service";
import { LocalstorageHelper } from "src/app/core/helpers/localstorage.helper";
import { GeneralService } from "src/app/core/services/general.service";
import { TradierService } from 'src/app/services/tradier.service';
import { AutoTradeService } from 'src/app/services/auto-trade.service';
import { StrategyService } from 'src/app/services/strategy.service';

// Components
import { CreateConfigModalComponent } from 'src/app/modals/create-config-modal.component';
import { TradingConsentModalComponent } from 'src/app/modals/trading-consent-modal.component';

@Component({
  selector: "app-header",
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css']
})
export class HeaderComponent implements OnInit, OnDestroy {
  @Input() viewMode: string = 'light-mode';
  @Output() loginEmitter = new EventEmitter<any>();
  @Output() changePasswordEmitter = new EventEmitter<any>();
  @ViewChild("autocomplete") autocomplete: AutoComplete;

  // Auto Trade Properties
  dryRun: boolean = false;
  isAutoTradeLoading: boolean = false;
  isAutoTradeRunning: boolean = false;
  isTradierAuthenticated: boolean = false;
  hasTradingConsent: boolean = false;
  visibleSidebar: boolean = false;

  // Track auto-trade process
  private autoTradeSubscription?: Subscription;

  // User & Session Properties
  text: string = '';
  accountNo: string = '';
  tradierdata: any = null;

  // Authentication Properties - ADDED
  isUserLoggedIn: boolean = false;
  userName: string = '';
  userEmail: string = '';

  // Search Properties
  results: Observable<any> = of([]);
  
  constructor(
    private dialog: MatDialog,
    private router: Router,
    private toastr: ToastrService,
    private authService: AuthService,
    private localstorageHelper: LocalstorageHelper,
    private generalService: GeneralService,
    private tradierService: TradierService,
    private autoTradeService: AutoTradeService,
    private strategyService: StrategyService,
    @Inject(DOCUMENT) private document: Document
  ) { }

  ngOnInit(): void {
    this.initializeAuthentication(); // MOVED: Initialize auth first
    this.initializeViewMode();
    this.initializeTradierData();
    this.initializeDryRunMode();
    this.checkAutoTradeStatus();
    this.checkTradierAuthentication();
    this.checkTradingConsent();
  }

  // ================= AUTHENTICATION METHODS =================

  private initializeAuthentication(): void {
    // Check initial login status
    this.isUserLoggedIn = this.checkLoginStatus();
    
    if (this.isUserLoggedIn) {
      this.loadUserProfile();
    }

    // Set up periodic auth checking
    this.setupAuthPolling();
  }

  private checkLoginStatus(): boolean {
    // Method 1: Use AuthService if available
    if (this.authService.isLoggedIn !== undefined) {
      return this.authService.isLoggedIn;
    }
    
    // Method 2: Check localStorage directly
    const userToken = localStorage.getItem('userToken');
    const userData = localStorage.getItem('userData');
    const authToken = localStorage.getItem('authToken');
    
    return !!(userToken || userData || authToken);
  }

  private loadUserProfile(): void {
    // Load user data from AuthService or localStorage
    if (this.authService.name && this.authService.name !== 'User') {
      this.userName = this.authService.name;
    } else {
      // Check localStorage for user data
      const userData = localStorage.getItem('userData');
      if (userData) {
        try {
          const user = JSON.parse(userData);
          this.userName = user.name || user.username || user.email || 'User';
          this.userEmail = user.email || '';
        } catch (e) {
          console.warn('Failed to parse user data:', e);
          this.userName = 'User';
        }
      } else {
        // Check for individual user items
        const userName = localStorage.getItem('userName');
        const userEmail = localStorage.getItem('userEmail');
        
        if (userName) {
          this.userName = userName;
        }
        if (userEmail) {
          this.userEmail = userEmail;
        }
      }
    }
  }

  private setupAuthPolling(): void {
    // Check auth status every 2 seconds (you can adjust this)
    setInterval(() => {
      const currentAuthStatus = this.isUserLoggedIn;
      const newAuthStatus = this.checkLoginStatus();
      
      if (currentAuthStatus !== newAuthStatus) {
        this.isUserLoggedIn = newAuthStatus;
        if (this.isUserLoggedIn) {
          this.loadUserProfile();
          console.log('User login detected');
        } else {
          this.userName = '';
          this.userEmail = '';
          console.log('User logout detected');
        }
      }
    }, 2000);
  }

  // ================= INITIALIZATION METHODS =================

  private initializeViewMode(): void {
    if (this.localstorageHelper.getViewMode) {
      this.localstorageHelper.getViewMode().subscribe((mode: string) => {
        this.viewMode = mode || 'light-mode';
        this.replaceBodyTheme(this.viewMode);
      });
    } else {
      const savedMode = localStorage.getItem('viewMode') || 'light-mode';
      this.viewMode = savedMode;
      this.replaceBodyTheme(this.viewMode);
    }
  }

  private initializeTradierData(): void {
    if (this.localstorageHelper.tradierCred$) {
      this.localstorageHelper.tradierCred$.subscribe((tradierCred: any) => {
        if (tradierCred?.TradierAccountNo || tradierCred?.accountNo) {
          this.accountNo = tradierCred.TradierAccountNo || tradierCred.accountNo;
          this.isTradierAuthenticated = true;
          this.loadAccountBalance();
        } else {
          this.accountNo = "";
          this.tradierdata = null;
          this.isTradierAuthenticated = false;
        }
      });
    } else {
      const tradierData = localStorage.getItem('tradierCredentials');
      if (tradierData) {
        const creds = JSON.parse(tradierData);
        this.accountNo = creds.TradierAccountNo || creds.accountNo || '';
        this.isTradierAuthenticated = !!this.accountNo;
      }
    }
  }

  private initializeDryRunMode(): void {
    if (this.autoTradeService.getDryRunMode) {
      this.dryRun = this.autoTradeService.getDryRunMode();
    } else {
      const dryRunMode = localStorage.getItem('dryRunMode');
      this.dryRun = dryRunMode ? JSON.parse(dryRunMode) : true;
    }
  }

  // ================= LOGIN/LOGOUT METHODS =================

  performLogin(): void { 
    console.log('Login button clicked');
    this.loginEmitter.emit(true);
    
    // Set up a listener for login completion
    setTimeout(() => {
      this.refreshAuthStatus();
    }, 1000);
  }

  performLogout(): void {
    console.log('Logout initiated');
    
    if (this.isAutoTradeRunning) {
      this.stopAutoTrade();
    }
    
    if (this.authService.logout && typeof this.authService.logout === 'function') {
      this.authService.logout().subscribe(() => {
        this.handleLogoutSuccess();
      }, (error) => {
        console.error('Logout error:', error);
        this.handleLogoutSuccess(); // Still clear local data
      });
    } else {
      this.handleLogoutSuccess();
    }
  }

  private handleLogoutSuccess(): void {
    // Clear all user-related data
    this.clearUserData();
    
    // Update UI state
    this.isUserLoggedIn = false;
    this.userName = '';
    this.userEmail = '';
    this.isTradierAuthenticated = false;
    this.hasTradingConsent = false;
    this.accountNo = '';
    this.tradierdata = null;
    
    this.toastr.info("You have been signed out");
    
    // Refresh the page to ensure clean state
    setTimeout(() => {
      window.location.reload();
    }, 500);
  }

  private clearUserData(): void {
    if (this.localstorageHelper.setloginToTradier) {
      this.localstorageHelper.setloginToTradier("", "");
    }
    
    // Clear specific user-related items instead of all localStorage
    const userItems = [
      'userToken', 'userData', 'authToken', 'userName', 'userEmail',
      'tradierCredentials', 'tradier_token', 'tradier_session',
      'tradier_trading_consent', 'tradier_consent_granted'
    ];
    
    userItems.forEach(item => {
      localStorage.removeItem(item);
    });
  }

  private refreshAuthStatus(): void {
    const wasLoggedIn = this.isUserLoggedIn;
    this.isUserLoggedIn = this.checkLoginStatus();
    
    if (this.isUserLoggedIn && !wasLoggedIn) {
      this.loadUserProfile();
      console.log('Login status refreshed: User is logged in');
    } else if (!this.isUserLoggedIn && wasLoggedIn) {
      console.log('Login status refreshed: User is logged out');
    }
  }

  // ================= TRADIER AUTHENTICATION & CONSENT METHODS =================

  private async checkTradierAuthentication(): Promise<void> {
    try {
      if (this.tradierService.hasValidToken) {
        this.isTradierAuthenticated = this.tradierService.hasValidToken();
      } else {
        this.isTradierAuthenticated = !!this.accountNo;
      }
      
      console.log('Tradier authenticated:', this.isTradierAuthenticated);
    } catch (error) {
      console.error('Error checking Tradier authentication:', error);
      this.isTradierAuthenticated = false;
    }
  }

  // Comprehensive consent checking
  private async checkTradingConsent(): Promise<void> {
    try {
      // First check local storage
      if (this.tradierService.checkStoredConsent) {
        this.hasTradingConsent = this.tradierService.checkStoredConsent();
      } else {
        this.hasTradingConsent = localStorage.getItem('tradier_trading_consent') === 'true';
      }

      // If we have local consent, verify with API
      if (this.hasTradingConsent && this.tradierService.checkTradingConsent) {
        const response = await this.tradierService.checkTradingConsent().toPromise();
        this.hasTradingConsent = response?.hasConsent || false;
        
        // Update local storage based on API response
        if (!this.hasTradingConsent) {
          localStorage.removeItem('tradier_trading_consent');
          localStorage.removeItem('tradier_consent_granted');
        }
      }

      console.log('Trading consent status:', this.hasTradingConsent);
    } catch (error) {
      console.error('Error checking trading consent:', error);
      this.hasTradingConsent = false;
    }
  }

  async onTradierLoginClick(): Promise<void> {
    if (this.isAutoTradeLoading) return;
    
    this.isAutoTradeLoading = true;
    
    try {
      if (!this.isUserLoggedIn) {
        this.showLoginPopup();
        return;
      }

      await this.handleTradierAuthentication();
      
    } catch (error) {
      console.error('Tradier login failed:', error);
      this.toastr.error('Failed to authenticate with Tradier');
    } finally {
      this.isAutoTradeLoading = false;
    }
  }

  private async handleTradierAuthentication(): Promise<void> {
    this.toastr.info('Redirecting to Tradier authentication...');
    
    if (this.tradierService.startConsent) {
      const currentUrl = window.location.origin + '/auto-trade';
      this.tradierService.startConsent(currentUrl);
    } else {
      window.location.href = '/tradier-auth';
    }
  }

  // ================= AUTO TRADE METHODS =================
  
  async onAutoTradeClick(): Promise<void> {
    if (this.isAutoTradeLoading) return;
    
    this.isAutoTradeLoading = true;
    
    try {
      // Step 1: Check if user is logged into app
      if (!this.isUserLoggedIn) {
        this.showLoginPopup();
        return;
      }

      // Step 2: Check Tradier authentication
      if (!this.isTradierAuthenticated) {
        await this.handleTradierAuthentication();
        return;
      }

      // Step 3: Check trading consent
      const hasConsent = await this.checkTradierConsent();
      if (!hasConsent) {
        await this.handleTradierConsent();
        return;
      }

      // Step 4: Open strategy configuration modal
      this.openStrategyConfigurationModal();

    } catch (error) {
      console.error('Auto trade initialization failed:', error);
      this.toastr.error('Failed to initialize auto trading');
    } finally {
      this.isAutoTradeLoading = false;
    }
  }

  async toggleAutoTrade(): Promise<void> {
    if (this.isAutoTradeLoading) return;
    
    if (!this.isTradierAuthenticated) {
      this.toastr.warning('Please login to Tradier first');
      return;
    }
    
    if (this.isAutoTradeRunning) {
      this.stopAutoTrade();
    } else {
      await this.startAutoTrade();
    }
  }

  private async startAutoTrade(): Promise<void> {
    this.isAutoTradeLoading = true;
    
    try {
      if (!this.isUserLoggedIn) {
        this.showLoginPopup();
        return;
      }

      if (!this.isTradierAuthenticated) {
        this.toastr.warning('Tradier authentication required');
        return;
      }

      const hasConsent = await this.checkTradierConsent();
      if (!hasConsent) {
        await this.handleTradierConsent();
        return;
      }

      this.openStrategyConfigurationModal();

    } catch (error) {
      console.error('Auto trade initialization failed:', error);
      this.toastr.error('Failed to initialize auto trading');
      this.isAutoTradeLoading = false;
    }
  }

  stopAutoTrade(): void {
    this.isAutoTradeLoading = true;
    
    console.log('🛑 Stopping auto trade...');
    
    if (this.autoTradeSubscription) {
      this.autoTradeSubscription.unsubscribe();
      this.autoTradeSubscription = undefined;
    }
    
    // Safe service call
    try {
      const service = this.autoTradeService as any;
      if (service.stopAutoTrade && typeof service.stopAutoTrade === 'function') {
        service.stopAutoTrade().subscribe({
          next: () => this.handleAutoTradeStop(),
          error: () => this.handleAutoTradeStop()
        });
        return;
      }
    } catch (error) {
      console.warn('AutoTradeService.stopAutoTrade failed:', error);
    }
    
    this.handleAutoTradeStop();
  }

  private handleAutoTradeStop(): void {
    this.isAutoTradeRunning = false;
    this.isAutoTradeLoading = false;
    this.toastr.success('Auto trade stopped successfully');
    console.log('✅ Auto trade stopped');
  }

  private checkAutoTradeStatus(): void {
    this.isAutoTradeRunning = false;
  }

  // ================= ENHANCED TRADIER CONSENT METHODS =================

  private async checkTradierConsent(): Promise<boolean> {
    try {
      // Update consent status first
      await this.checkTradingConsent();
      
      if (this.tradierService.checkTradingConsent) {
        const response = await this.tradierService.checkTradingConsent().toPromise();
        this.hasTradingConsent = response?.hasConsent || false;
        return this.hasTradingConsent;
      }
      
      // Fallback to local storage check
      return this.hasTradingConsent;
    } catch (error) {
      console.error('Error checking trading consent:', error);
      this.hasTradingConsent = false;
      return false;
    }
  }

  private async handleTradierConsent(): Promise<void> {
    // Show consent modal for better user experience
    const dialogRef = this.dialog.open(TradingConsentModalComponent, {
      width: '600px',
      disableClose: true,
      data: {
        hasToken: this.isTradierAuthenticated,
        hasConsent: this.hasTradingConsent
      }
    });

    dialogRef.afterClosed().subscribe(async (result) => {
      if (result?.granted) {
        this.toastr.info('Redirecting to Tradier for authorization...');
        
        // Use service method if available, otherwise direct redirect
        if (this.tradierService.requestTradingConsent) {
          const redirectUri = window.location.origin + '/tradier-callback';
          this.tradierService.requestTradingConsent(redirectUri);
        } else if (this.tradierService.getTradingConsentUrl) {
          const consentUrl = this.tradierService.getTradingConsentUrl(window.location.origin + '/tradier-callback');
          window.location.href = consentUrl;
        } else {
          window.location.href = '/tradier-consent';
        }
      } else if (result?.learnMore) {
        // Open Tradier documentation
        window.open('https://documentation.tradier.com/brokerage-api/authentication/oauth2', '_blank');
      } else {
        this.toastr.warning('Trading consent is required for auto trading features');
        this.isAutoTradeLoading = false;
      }
    });
  }

  // Method to manually check consent status
  async refreshConsentStatus(): Promise<void> {
    this.isAutoTradeLoading = true;
    try {
      await this.checkTradingConsent();
      if (this.hasTradingConsent) {
        this.toastr.success('Trading consent verified');
      } else {
        this.toastr.warning('No trading consent found');
      }
    } catch (error) {
      this.toastr.error('Failed to check consent status');
    } finally {
      this.isAutoTradeLoading = false;
    }
  }

  // Method to revoke consent
  async revokeTradingConsent(): Promise<void> {
    if (!this.hasTradingConsent) {
      this.toastr.info('No trading consent to revoke');
      return;
    }

    const confirmed = confirm('Are you sure you want to revoke trading consent? This will disable auto trading features.');
    if (!confirmed) return;

    this.isAutoTradeLoading = true;
    try {
      if (this.tradierService.revokeTradingConsent) {
        await this.tradierService.revokeTradingConsent().toPromise();
      }
      
      // Clear local storage
      localStorage.removeItem('tradier_trading_consent');
      localStorage.removeItem('tradier_consent_granted');
      
      this.hasTradingConsent = false;
      this.toastr.success('Trading consent revoked successfully');
      
      // Stop auto trade if running
      if (this.isAutoTradeRunning) {
        this.stopAutoTrade();
      }
    } catch (error) {
      console.error('Error revoking trading consent:', error);
      this.toastr.error('Failed to revoke trading consent');
    } finally {
      this.isAutoTradeLoading = false;
    }
  }

  // ================= STRATEGY CONFIGURATION =================

  private openStrategyConfigurationModal(): void {
    const dialogRef = this.dialog.open(CreateConfigModalComponent, {
      width: '800px',
      maxWidth: '95vw',
      height: '90vh',
      disableClose: true,
      data: {
        symbol: this.getCurrentSymbol(),
        dryRun: this.dryRun,
        hasTradingConsent: this.hasTradingConsent
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      this.isAutoTradeLoading = false;
      
      if (result?.success) {
        this.isAutoTradeRunning = true;
        this.toastr.success('Auto trade strategy started successfully!');
        this.router.navigate(['/auto-trade/strategies']);
        
        if (result.autoTradeProcess) {
          this.autoTradeSubscription = result.autoTradeProcess.subscribe({
            complete: () => {
              this.isAutoTradeRunning = false;
              this.toastr.info('Auto trade process completed');
            },
            error: (error) => {
              this.isAutoTradeRunning = false;
              console.error('Auto trade process error:', error);
            }
          });
        }
      }
    });
  }

  triggerAutoTrade(): void {
    if (this.isAutoTradeLoading || this.isAutoTradeRunning) return;

    // Check consent before triggering
    if (!this.hasTradingConsent) {
      this.toastr.warning('Trading consent required. Please configure auto trade first.');
      return;
    }

    this.isAutoTradeLoading = true;
    
    if (this.autoTradeService.triggerAutoTrade) {
      this.autoTradeService.triggerAutoTrade(this.dryRun).subscribe({
        next: (response) => {
          this.toastr.success('Auto trade executed successfully!');
          console.log('Auto trade results:', response);
        },
        error: (error) => {
          console.error('Auto trade execution failed:', error);
          this.toastr.error('Failed to execute auto trade');
        },
        complete: () => {
          this.isAutoTradeLoading = false;
        }
      });
    } else {
      this.toastr.warning('Auto trade service not available');
      this.isAutoTradeLoading = false;
    }
  }

  toggleDryRun(): void {
    if (this.isAutoTradeRunning) {
      this.toastr.warning('Cannot change Dry Run mode while auto-trade is running');
      return;
    }
    
    this.dryRun = !this.dryRun;
    
    if (this.autoTradeService.setDryRunMode) {
      this.autoTradeService.setDryRunMode(this.dryRun);
    } else {
      localStorage.setItem('dryRunMode', JSON.stringify(this.dryRun));
    }
    
    const message = `Dry Run mode ${this.dryRun ? 'enabled' : 'disabled'}`;
    this.toastr.info(message);
  }

  // ================= HELPER METHODS =================

  private loadAccountBalance(): void {
    console.log('Loading account balance for:', this.accountNo);
  }

  private showLoginPopup(): void {
    this.loginEmitter.emit(true);
  }

  private getCurrentSymbol(): string {
    if (this.localstorageHelper.getLatestViewedSymbol) {
      return this.localstorageHelper.getLatestViewedSymbol() || '';
    }
    return localStorage.getItem('latestSymbol') || '';
  }

  private replaceBodyTheme(mode: string): void {
    const body = this.document.body;
    body.classList.remove('night-mode', 'light-mode');
    body.classList.add(mode);
  }

  // ================= CLEANUP =================

  ngOnDestroy(): void {
    if (this.autoTradeSubscription) {
      this.autoTradeSubscription.unsubscribe();
    }
  }

  // ================= EXISTING HEADER METHODS =================
  
  performChangePasword(): void { 
    this.changePasswordEmitter.emit(); 
  }

  onLoginToTradierClick(): void { 
    if (this.authService.doAuthorization) {
      this.authService.doAuthorization(false, "auto-trade", () => { 
        this.checkTradierAuthentication();
        this.checkTradingConsent();
      }); 
    } else {
      this.onTradierLoginClick();
    }
  }

  switchMode(mode: string): void {
    this.viewMode = mode;
    
    if (this.localstorageHelper.setViewMode) {
      this.localstorageHelper.setViewMode(this.viewMode);
    } else {
      localStorage.setItem('viewMode', this.viewMode);
    }
    
    this.replaceBodyTheme(this.viewMode);
  }

  // ================= SEARCH METHODS =================

  search(event: any): void {
    if (event.type === "keyup") return;
    
    if (this.generalService.getSearchCompanies) {
      this.results = this.generalService.getSearchCompanies(event.query);
    } else {
      this.results = of([]);
    }
  }

  onSelect(event: any): void { 
    this.router.navigate(["/stockchart/" + event.ticker]); 
  }

  onKeyUp(event: any): void {
    if (event.key === "Enter") {
      this.clearSuggestions();
      this.clearInput();
      if (this.autocomplete) {
        this.autocomplete.hide();
      }
      this.router.navigate(["/stockchart/" + event.target.value]);
    }
  }

  clearInput(): void { 
    this.text = ''; 
  }

  clearSuggestions(): void { 
    this.results = of([]); 
  }

  analyze(): void { 
    if (this.text) {
      this.router.navigate(["/stockchart/" + this.text]); 
    }
  }

  // ================= NAVIGATION METHODS =================
  
  navigateToAutoTradeConfigs(): void {
    this.router.navigate(['/auto-trade/configs']);
  }

  navigateToAutoTradeStrategies(): void {
    this.router.navigate(['/auto-trade/strategies']);
  }

  // ================= GETTERS =================

  get isLoggedIn(): boolean { 
    return this.isUserLoggedIn; // Use our local state
  }

  get name(): string { 
    return this.userName || 'User';
  }

  get latestSymbol(): string { 
    return this.getCurrentSymbol();
  }

  get autoTradeButtonText(): string {
    if (this.isAutoTradeLoading) return 'Loading...';
    return this.isAutoTradeRunning ? 'Stop Auto Trade' : 'Start Auto Trade';
  }

  get consentStatusText(): string {
    if (!this.isTradierAuthenticated) return 'Not Authenticated';
    return this.hasTradingConsent ? 'Consent Granted' : 'Consent Required';
  }

  get consentStatusColor(): string {
    if (!this.isTradierAuthenticated) return 'warning';
    return this.hasTradingConsent ? 'success' : 'danger';
  }

  // ADDED: Getters for template visibility
  get showLoginButton(): boolean {
    return !this.isUserLoggedIn;
  }

  get showUserMenu(): boolean {
    return this.isUserLoggedIn;
  }
}