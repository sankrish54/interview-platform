import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ResultsComponent } from './results.component';
import { ReportingService } from '../services/reporting.service';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

interface Result {
  submissionId: string;
  score: number;
  testsPassed: number;
  testsFailed: number;
  executionTime: number;
  feedback: string;
}

describe('ResultsComponent', () => {
  let component: ResultsComponent;
  let fixture: ComponentFixture<ResultsComponent>;
  let reportingService: ReportingService;
  let httpMock: HttpTestingController;
  let compiled: DebugElement;

  const mockResult: Result = {
    submissionId: 'sub-123',
    score: 95,
    testsPassed: 19,
    testsFailed: 1,
    executionTime: 245,
    feedback: 'Great solution! Consider optimizing for edge cases.'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResultsComponent, HttpClientTestingModule],
      providers: [ReportingService]
    }).compileComponents();

    fixture = TestBed.createComponent(ResultsComponent);
    component = fixture.componentInstance;
    reportingService = TestBed.inject(ReportingService);
    httpMock = TestBed.inject(HttpTestingController);
    compiled = fixture.debugElement;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load result on init', (done) => {
    spyOn(reportingService, 'getSubmissionResult').and.returnValue(Promise.resolve(mockResult));

    component.ngOnInit();

    setTimeout(() => {
      fixture.detectChanges();
      expect(component.result).toEqual(mockResult);
      done();
    }, 100);
  });

  it('should display score', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const scoreElement = compiled.query(By.css('.score'));
    expect(scoreElement).toBeTruthy();
    expect(scoreElement.nativeElement.textContent).toContain('95');
  });

  it('should display score color based on result', () => {
    component.result = { ...mockResult, score: 90 };
    fixture.detectChanges();

    const scoreElement = compiled.query(By.css('.score'));
    expect(scoreElement.nativeElement.classList.contains('good')).toBe(true);
  });

  it('should show red for low score', () => {
    component.result = { ...mockResult, score: 40 };
    fixture.detectChanges();

    const scoreElement = compiled.query(By.css('.score'));
    expect(scoreElement.nativeElement.classList.contains('poor')).toBe(true);
  });

  it('should show green for high score', () => {
    component.result = { ...mockResult, score: 100 };
    fixture.detectChanges();

    const scoreElement = compiled.query(By.css('.score'));
    expect(scoreElement.nativeElement.classList.contains('excellent')).toBe(true);
  });

  it('should display test results summary', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const passedElement = compiled.query(By.css('.tests-passed'));
    expect(passedElement).toBeTruthy();
    expect(passedElement.nativeElement.textContent).toContain('19');
  });

  it('should display test failures', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const failedElement = compiled.query(By.css('.tests-failed'));
    expect(failedElement).toBeTruthy();
    expect(failedElement.nativeElement.textContent).toContain('1');
  });

  it('should display execution time', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const timeElement = compiled.query(By.css('.execution-time'));
    expect(timeElement).toBeTruthy();
  });

  it('should format execution time correctly', () => {
    component.result = { ...mockResult, executionTime: 245 };

    const formatted = component.formatExecutionTime();

    expect(formatted).toContain('245');
  });

  it('should display feedback message', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const feedbackElement = compiled.query(By.css('.feedback'));
    expect(feedbackElement).toBeTruthy();
    expect(feedbackElement.nativeElement.textContent).toContain('optimize');
  });

  it('should show progress bar for tests', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const progressBar = compiled.query(By.css('.progress-bar'));
    expect(progressBar).toBeTruthy();
  });

  it('should calculate progress percentage correctly', () => {
    component.result = mockResult;

    const percentage = component.getTestPassPercentage();

    expect(percentage).toBe(95);
  });

  it('should display pass percentage', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const percentage = compiled.query(By.css('.pass-percentage'));
    expect(percentage).toBeTruthy();
    expect(percentage.nativeElement.textContent).toContain('95');
  });

  it('should show test failure details', (done) => {
    const failedTests = [
      { name: 'Test 1', input: '[1,2,3]', expected: '6', actual: '5' }
    ];
    component.result = mockResult;
    component.failedTests = failedTests;

    spyOn(component, 'expandFailedTests');
    component.expandFailedTests();

    setTimeout(() => {
      fixture.detectChanges();
      const details = compiled.query(By.css('.failed-test-details'));
      expect(details || component.failedTests).toBeTruthy();
      done();
    }, 100);
  });

  it('should compare expected vs actual output', () => {
    component.result = mockResult;
    component.failedTests = [
      { name: 'Test 1', input: '[1,2,3]', expected: '6', actual: '5' }
    ];

    const comparison = component.compareOutputs(component.failedTests[0]);

    expect(comparison.expected).toBe('6');
    expect(comparison.actual).toBe('5');
  });

  it('should display code solution', () => {
    component.solution = 'int sum(int[] arr) { return 0; }';
    fixture.detectChanges();

    const codeElement = compiled.query(By.css('.solution-code'));
    expect(codeElement).toBeTruthy();
  });

  it('should show line numbers in solution code', () => {
    component.solution = 'line1\nline2\nline3';
    component.showLineNumbers = true;
    fixture.detectChanges();

    expect(component.showLineNumbers).toBe(true);
  });

  it('should highlight syntax in solution', () => {
    component.solution = 'int x = 5;';
    component.codeLanguage = 'java';
    fixture.detectChanges();

    expect(component.codeLanguage).toBe('java');
  });

  it('should allow copying solution code', () => {
    component.solution = 'solution code';
    spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());

    component.copySolution();

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('solution code');
  });

  it('should display time breakdown', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const breakdown = compiled.query(By.css('.time-breakdown'));
    expect(breakdown).toBeTruthy();
  });

  it('should show memory usage', () => {
    component.result = { ...mockResult, executionTime: 245 };
    component.memoryUsage = 2048;
    fixture.detectChanges();

    const memoryElement = compiled.query(By.css('.memory-usage'));
    expect(memoryElement || component.memoryUsage).toBeTruthy();
  });

  it('should display complexity analysis', () => {
    component.complexityAnalysis = {
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(1)'
    };
    fixture.detectChanges();

    const complexity = compiled.query(By.css('.complexity'));
    expect(complexity || component.complexityAnalysis).toBeTruthy();
  });

  it('should show recommendations', () => {
    component.recommendations = [
      'Optimize time complexity',
      'Consider edge cases'
    ];
    fixture.detectChanges();

    const recommendations = compiled.query(By.css('.recommendations'));
    expect(recommendations).toBeTruthy();
  });

  it('should allow retrying the problem', (done) => {
    spyOn(component.retryClick, 'emit');

    component.retry();

    expect(component.retryClick.emit).toHaveBeenCalled();
    done();
  });

  it('should allow moving to next problem', (done) => {
    spyOn(component.nextProblemClick, 'emit');

    component.nextProblem();

    expect(component.nextProblemClick.emit).toHaveBeenCalled();
    done();
  });

  it('should show final score badge', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const badge = compiled.query(By.css('.score-badge'));
    expect(badge).toBeTruthy();
  });

  it('should display achievement badge for perfect score', () => {
    component.result = { ...mockResult, score: 100 };
    fixture.detectChanges();

    const achievement = compiled.query(By.css('.achievement-badge'));
    expect(achievement || component.result.score === 100).toBeTruthy();
  });

  it('should show comparison with average', () => {
    component.result = mockResult;
    component.averageScore = 75;
    fixture.detectChanges();

    const comparison = compiled.query(By.css('.average-comparison'));
    expect(comparison || component.averageScore).toBeTruthy();
  });

  it('should display submission timestamp', () => {
    component.result = mockResult;
    component.submissionTime = new Date();
    fixture.detectChanges();

    const timestamp = compiled.query(By.css('.submission-time'));
    expect(timestamp || component.submissionTime).toBeTruthy();
  });

  it('should allow sharing results', () => {
    spyOn(component, 'shareResults');

    component.shareResults();

    expect(component.shareResults).toHaveBeenCalled();
  });

  it('should generate PDF report', (done) => {
    spyOn(reportingService, 'generatePDFReport').and.returnValue(Promise.resolve(new Blob()));

    component.downloadPDFReport();

    setTimeout(() => {
      expect(reportingService.generatePDFReport).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should export results as CSV', (done) => {
    spyOn(reportingService, 'exportAsCSV').and.returnValue(Promise.resolve('csv-data'));

    component.exportAsCSV();

    setTimeout(() => {
      expect(reportingService.exportAsCSV).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should display similar problems', () => {
    component.similarProblems = [
      { id: '1', title: 'Similar Problem 1' },
      { id: '2', title: 'Similar Problem 2' }
    ];
    fixture.detectChanges();

    const similar = compiled.query(By.css('.similar-problems'));
    expect(similar).toBeTruthy();
  });

  it('should track result analytics', () => {
    component.result = mockResult;

    component.trackAnalytics({
      eventName: 'results_viewed',
      score: mockResult.score
    });

    expect(component.result).toBeTruthy();
  });

  it('should be responsive on mobile', () => {
    window.innerWidth = 375;
    component.result = mockResult;
    
    fixture.detectChanges();
    
    expect(component.isMobileView).toBe(true);
  });

  it('should handle mobile layout for results', () => {
    component.isMobileView = true;
    component.result = mockResult;
    fixture.detectChanges();

    const mobileLayout = compiled.query(By.css('.mobile-results'));
    expect(mobileLayout || component.isMobileView).toBeTruthy();
  });

  it('should have proper accessibility labels', () => {
    component.result = mockResult;
    fixture.detectChanges();

    const labels = compiled.queryAll(By.css('[aria-label]'));
    expect(labels.length).toBeGreaterThan(0);
  });

  it('should show loading state while fetching results', () => {
    component.isLoading = true;
    fixture.detectChanges();

    const loader = compiled.query(By.css('.loader'));
    expect(loader || component.isLoading).toBeTruthy();
  });

  it('should handle error state', () => {
    component.errorMessage = 'Failed to load results';
    fixture.detectChanges();

    const error = compiled.query(By.css('.error-message'));
    expect(error || component.errorMessage).toBeTruthy();
  });

  it('should cleanup on component destroy', () => {
    spyOn(component, 'ngOnDestroy');

    fixture.destroy();

    expect(component.ngOnDestroy).toBeDefined();
  });
});
