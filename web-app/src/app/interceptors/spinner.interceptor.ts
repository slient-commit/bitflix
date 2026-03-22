import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';
import { SpinnerService } from '../services/spinner.service';
import { inject } from '@angular/core';

let activeRequests = 0;

export const spinnerInterceptor: HttpInterceptorFn = (req, next) => {
  const spinnerService = inject(SpinnerService);

  // Show spinner only if no other requests are active
  if (activeRequests === 0) {
    spinnerService.show();
  }

  activeRequests++;

  return next(req).pipe(
    finalize(() => {
      activeRequests--;
      // Hide spinner only when all requests are complete
      if (activeRequests === 0) {
        spinnerService.hide();
      }
    })
  );
};
