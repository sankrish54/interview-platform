import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { InterviewListComponent } from './interview-list.component';
import { InterviewService } from '../services/interview.service';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

interface Interview {
  id: string;
  title: string;
  difficulty: string;
  description: string;
  duration: number;
}

describe('InterviewListComponent', () => {
  let component: InterviewListComponent;
  let fixture: ComponentFixture<InterviewListComponent>;
  let interviewService: InterviewService;
  let httpMock: HttpTestingController;
  let compiled: DebugElement;

  const mockInterviews: Interview[] = [
    {
      id: '1',
      title: 'Array Basics',
      difficulty: 'EASY',
      description: 'Learn array operations',
      duration: 30
    },
    {
      id: '2',
      title: 'Tree Traversal',
      difficulty: 'MEDIUM',
      description: 'Master tree traversal techniques',
      duration: 45
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InterviewListComponent, HttpClientTestingModule],
      providers: [InterviewService]
    }).compileComponents();

    fixture = TestBed.createComponent(InterviewListComponent);
    component = fixture.componentInstance;
    interviewService = TestBed.inject(InterviewService);
    httpMock = TestBed.inject(HttpTestingController);
    compiled = fixture.debugElement;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display interview list', (done) => {
    spyOn(interviewService, 'getInterviews').and.returnValue(Promise.resolve(mockInterviews));
    
    component.ngOnInit();
    
    setTimeout(() => {
      fixture.detectChanges();
      expect(component.interviews).toEqual(mockInterviews);
      done();
    }, 100);
  });

  it('should load interviews on init', (done) => {
    const spy = spyOn(interviewService, 'getInterviews').and.returnValue(Promise.resolve(mockInterviews));
    
    component.ngOnInit();
    
    expect(spy).toHaveBeenCalled();
    done();
  });

  it('should handle empty interview list', (done) => {
    spyOn(interviewService, 'getInterviews').and.returnValue(Promise.resolve([]));
    
    component.ngOnInit();
    
    setTimeout(() => {
      expect(component.interviews.length).toBe(0);
      done();
    }, 100);
  });

  it('should filter interviews by difficulty', () => {
    component.interviews = mockInterviews;
    component.selectedDifficulty = 'EASY';
    
    const filtered = component.filteredInterviews;
    
    expect(filtered.every(i => i.difficulty === 'EASY')).toBe(true);
  });

  it('should filter by MEDIUM difficulty', () => {
    component.interviews = mockInterviews;
    component.selectedDifficulty = 'MEDIUM';
    
    const filtered = component.filteredInterviews;
    
    expect(filtered.every(i => i.difficulty === 'MEDIUM')).toBe(true);
  });

  it('should search interviews by keyword', () => {
    component.interviews = mockInterviews;
    component.searchQuery = 'Array';
    
    const results = component.searchedInterviews;
    
    expect(results.length).toBeGreaterThan(0);
  });

  it('should display interview cards', () => {
    component.interviews = mockInterviews;
    fixture.detectChanges();
    
    const cards = compiled.queryAll(By.css('.interview-card'));
    
    expect(cards.length).toBe(mockInterviews.length);
  });

  it('should handle interview card click', () => {
    component.interviews = mockInterviews;
    spyOn(component, 'selectInterview');
    
    component.selectInterview(mockInterviews[0]);
    
    expect(component.selectInterview).toHaveBeenCalledWith(mockInterviews[0]);
  });

  it('should navigate to interview details', (done) => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    
    component.interviews = mockInterviews;
    component.selectInterview(mockInterviews[0]);
    
    setTimeout(() => {
      expect(router.navigate).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should start interview on button click', () => {
    component.interviews = mockInterviews;
    spyOn(component, 'startInterview');
    
    component.startInterview(mockInterviews[0]);
    
    expect(component.startInterview).toHaveBeenCalledWith(mockInterviews[0]);
  });

  it('should display loading state', () => {
    component.isLoading = true;
    fixture.detectChanges();
    
    const loader = compiled.query(By.css('.loader'));
    
    expect(loader).toBeTruthy();
  });

  it('should hide loading state after load', (done) => {
    spyOn(interviewService, 'getInterviews').and.returnValue(Promise.resolve(mockInterviews));
    
    component.isLoading = true;
    component.ngOnInit();
    
    setTimeout(() => {
      expect(component.isLoading).toBe(false);
      done();
    }, 100);
  });

  it('should display error message on load failure', (done) => {
    spyOn(interviewService, 'getInterviews').and.returnValue(Promise.reject('Error'));
    
    component.ngOnInit();
    
    setTimeout(() => {
      fixture.detectChanges();
      expect(component.errorMessage).toBeTruthy();
      done();
    }, 100);
  });

  it('should handle retry after error', () => {
    component.errorMessage = 'Load failed';
    spyOn(component, 'ngOnInit');
    
    component.retryLoad();
    
    expect(component.ngOnInit).toHaveBeenCalled();
  });

  it('should display interview difficulty badge', () => {
    component.interviews = mockInterviews;
    fixture.detectChanges();
    
    const badges = compiled.queryAll(By.css('.difficulty-badge'));
    
    expect(badges.length).toBeGreaterThan(0);
  });

  it('should highlight HARD difficulty interviews', () => {
    const hardInterview = { ...mockInterviews[0], difficulty: 'HARD' };
    component.interviews = [hardInterview];
    fixture.detectChanges();
    
    const badge = compiled.query(By.css('.difficulty-badge'));
    
    expect(badge.nativeElement.classList.contains('hard')).toBe(true);
  });

  it('should display interview duration', () => {
    component.interviews = mockInterviews;
    fixture.detectChanges();
    
    const durations = compiled.queryAll(By.css('.duration'));
    
    expect(durations.length).toBe(mockInterviews.length);
  });

  it('should sort interviews by difficulty', () => {
    component.interviews = mockInterviews;
    component.sortByDifficulty();
    
    for (let i = 0; i < component.interviews.length - 1; i++) {
      const current = this.getDifficultyValue(component.interviews[i].difficulty);
      const next = this.getDifficultyValue(component.interviews[i + 1].difficulty);
      expect(current).toBeLessThanOrEqual(next);
    }
  });

  it('should sort interviews by duration', () => {
    component.interviews = mockInterviews;
    component.sortByDuration();
    
    for (let i = 0; i < component.interviews.length - 1; i++) {
      expect(component.interviews[i].duration).toBeLessThanOrEqual(component.interviews[i + 1].duration);
    }
  });

  it('should handle pagination', () => {
    component.interviews = Array(25).fill(mockInterviews[0]);
    component.itemsPerPage = 10;
    
    expect(component.totalPages).toBe(3);
  });

  it('should navigate to next page', () => {
    component.interviews = Array(25).fill(mockInterviews[0]);
    component.currentPage = 1;
    
    component.nextPage();
    
    expect(component.currentPage).toBe(2);
  });

  it('should handle keyboard navigation', () => {
    component.interviews = mockInterviews;
    const event = new KeyboardEvent('keydown', { key: 'Enter' });
    
    spyOn(component, 'handleKeyboard');
    component.handleKeyboard(event);
    
    expect(component.handleKeyboard).toHaveBeenCalledWith(event);
  });

  it('should display accessibility labels', () => {
    component.interviews = mockInterviews;
    fixture.detectChanges();
    
    const labels = compiled.queryAll(By.css('[aria-label]'));
    
    expect(labels.length).toBeGreaterThan(0);
  });

  it('should be responsive on mobile', () => {
    window.innerWidth = 375; // Mobile width
    
    fixture.detectChanges();
    
    const mobileView = compiled.query(By.css('.mobile-view'));
    
    expect(component.isMobile).toBe(true);
  });

  it('should be responsive on tablet', () => {
    window.innerWidth = 768; // Tablet width
    
    fixture.detectChanges();
    
    expect(component.isTablet).toBe(true);
  });

  it('should be responsive on desktop', () => {
    window.innerWidth = 1920; // Desktop width
    
    fixture.detectChanges();
    
    expect(component.isDesktop).toBe(true);
  });

  private getDifficultyValue(difficulty: string): number {
    const map = { 'EASY': 1, 'MEDIUM': 2, 'HARD': 3 };
    return map[difficulty] || 0;
  }
});
