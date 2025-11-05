import { Component, OnInit } from '@angular/core';
import { StrategyService } from '../../services/strategy.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-config-list',
  templateUrl: './config-list.component.html',
  styleUrls: ['./config-list.component.css']
})
export class ConfigListComponent implements OnInit {
  list: any[] = [];
  userId = 1; // replace with actual authenticated user id

  constructor(private svc: StrategyService, private toastr: ToastrService) {}

  ngOnInit() {
    this.load();
  }

  load() {
    this.svc.list(this.userId).subscribe((res: any) => {
      this.list = res || [];
    }, err => {
      console.error(err);
      this.toastr.error('Failed loading configs.');
    });
  }

  toggleStatus(cfg: any) {
    const id = cfg.configId || cfg.ConfigId;
    const newStatus = !(cfg.statusFlag || cfg.StatusFlag);
    this.svc.setStatus(id, newStatus).subscribe(() => {
      this.toastr.success('Updated.');
      this.load();
    }, err => {
      console.error(err);
      this.toastr.error('Failed to update.');
    });
  }
}
