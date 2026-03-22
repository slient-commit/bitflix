import { Component } from '@angular/core';
import { SpinnerService } from '../services/spinner.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-spinner',
  imports: [CommonModule],
  providers: [SpinnerService],
  templateUrl: './spinner.component.html',
  styleUrl: './spinner.component.css',
})
export class SpinnerComponent {
  isLoading = false;

  constructor(private spinnerService: SpinnerService) {
    this.spinnerService.isLoading$.subscribe((loading) => {
      this.isLoading = loading;
    });
  }
}
