import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { AutoTradeService } from '../../../services/auto-trade.service';

@Component({
  selector: 'app-auto-trade-modal',
  templateUrl: './auto-trade-modal.component.html',
  styleUrls: ['./auto-trade-modal.component.css']
})
export class AutoTradeModalComponent implements OnInit {
  @Input() visible = false;
  @Input() editData: any = null; // edit mode
  @Output() closeModal = new EventEmitter<void>();
  @Output() saveSuccess = new EventEmitter<void>();

  strategyForm: FormGroup;
  symbols: string[] = ['AAPL', 'MSFT', 'GOOGL', 'AMZN']; // example
  strategies: string[] = ['TC FAST', 'TC POSITIONAL']; // example

  constructor(private fb: FormBuilder, private tradeService: AutoTradeService) {}

  ngOnInit(): void {
    this.strategyForm = this.fb.group({
      strategyName: ['', Validators.required],
      symbols: this.fb.array([], Validators.required),
      side: ['Buy', Validators.required],
      orderType: ['Market', Validators.required],
      quantity: [1, Validators.required],
      entryCondition: ['NextOpen'],
      exitCondition: [''],
      maxCapital: [null],
      validFrom: [''],
      validTo: [''],
      tradeSetupName: ['', Validators.required]
    });

    if (this.editData) this.populateForm(this.editData);
  }

  get selectedSymbols() {
    return this.strategyForm.get('symbols') as FormArray;
  }

  onSymbolChange(symbol: string, event: any) {
    if (event.target.checked) {
      this.selectedSymbols.push(this.fb.control(symbol));
    } else {
      const index = this.selectedSymbols.controls.findIndex(x => x.value === symbol);
      this.selectedSymbols.removeAt(index);
    }
  }

  populateForm(data: any) {
    this.strategyForm.patchValue({
      strategyName: data.strategyName,
      side: data.side,
      orderType: data.orderType,
      quantity: data.quantity,
      entryCondition: data.entryCondition,
      exitCondition: data.exitCondition,
      maxCapital: data.maxCapital,
      validFrom: data.validFrom,
      validTo: data.validTo,
      tradeSetupName: data.tradeSetupName
    });

    data.symbols.forEach(s => this.selectedSymbols.push(this.fb.control(s)));
  }

  save() {
    if (this.strategyForm.invalid) return;

    const payload = this.strategyForm.value;
    payload.symbols.forEach((sym: string) => {
      const body = { ...payload, symbol: sym, tradeSetupName: `${payload.tradeSetupName} for ${sym}` };
      this.tradeService.saveStrategy(body).subscribe(() => {
        this.saveSuccess.emit();
      });
    });

    this.close();
  }

  close() {
    this.visible = false;
    this.closeModal.emit();
  }
}
