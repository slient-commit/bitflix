import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SerieDetailModalComponent } from './serie-detail-modal.component';

describe('SerieDetailModalComponent', () => {
  let component: SerieDetailModalComponent;
  let fixture: ComponentFixture<SerieDetailModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SerieDetailModalComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SerieDetailModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
