import { Component, OnInit } from '@angular/core';
import { AutoTradeService } from '../services/auto-trade.service';
import { UserStrategyConfig } from '../models/user-strategy-config.model';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-auto-trade',
  templateUrl: './auto-trade.component.html',
  styleUrls: ['./auto-trade.component.css']
})
export class AutoTradeComponent {
  loading = false;
  message: string | null = null;

  constructor(private http: HttpClient) {}

  runAutoTrade() {
    this.loading = true;
    this.message = null;

    this.http.post<{ success: boolean, message: string }>('/api/autotrade/run', {})
      .subscribe({
        next: (res) => {
          this.message = res.message;
          this.loading = false;
        },
        error: (err) => {
          this.message = 'Error executing auto trade';
          console.error(err);
          this.loading = false;
        }
      });
  }
}

  /**
   * Run auto-trade
   * @param dryRun true = simulate trade, false = execute trade
   */
  runAutoTrade(dryRun: boolean) {
    this.isLoading = true;
    this.message = '';

    this.tradeService.runAutoTrade(dryRun).subscribe({
      next: res => {
        this.message = dryRun ? '✅ Dry-run completed!' : '🚀 Auto-trade executed!';
        this.isLoading = false;
        this.loadUserStrategies(); // reload strategy status after execution
      },
      error: err => {
        console.error(err);
        this.message = '❌ Error running auto-trade.';
        this.isLoading = false;
      }
    });
  }

  /**
   * Load saved user strategies
   */
  loadUserStrategies() {
    this.tradeService.getUserStrategies().subscribe({
      next: (res: UserStrategyConfig[]) => {
        this.strategies = res;
      },
      error: err => {
        console.error('Error loading strategies', err);
      }
    });
  }

  /**
   * Format strategy status for display
   */
  getStatusText(strategy: UserStrategyConfig): string {
    return strategy.statusFlag ? 'Ready' : 'Waiting';
  }
}
