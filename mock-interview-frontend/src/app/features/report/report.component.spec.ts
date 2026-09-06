import { ReportComponent } from './report.component';
import { of, throwError } from 'rxjs';

describe('ReportComponent', () => {
  let service: any; let component: ReportComponent;
  const cdr = { detectChanges: vi.fn() } as any;
  const route = { snapshot: { paramMap: { get: vi.fn(() => 's1') } } } as any;
  beforeEach(() => {
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: vi.fn(), getVoices: vi.fn(() => []) });
    service = { getReport: vi.fn(() => of({ data: { sessionId: 's1', totalScore: 88, scores: [{ metric: 'confidence', value: 85, weight: 0.5 }] } })) };
    component = new ReportComponent(route, service, cdr);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('loads a real report and exposes score helpers', () => {
    component.ngOnInit();
    expect(component.sessionId).toBe('s1');
    expect(component.report()?.totalScore).toBe(88);
    expect(component.loading()).toBe(false);
    expect(component.getScoreClass(90)).toBe('excellent');
    expect(component.getScoreClass(70)).toBe('good');
    expect(component.getScoreClass(30)).toBe('needs-work');
    expect(component.getWeightedScore({ value: 85, weight: 0.5 } as any)).toBe(43);
  });

  it('uses demo data for a demo route and for report failures', () => {
    route.snapshot.paramMap.get.mockReturnValue('demo');
    component = new ReportComponent(route, service, cdr);
    component.ngOnInit();
    expect(component.isDemo()).toBe(true);
    expect(component.report()?.sessionId).toBe('demo');

    route.snapshot.paramMap.get.mockReturnValue('s2');
    service.getReport.mockReturnValue(throwError(() => new Error('offline')));
    component = new ReportComponent(route, service, cdr);
    component.ngOnInit();
    expect(component.apiError()).toBe(true);
    expect(component.isDemo()).toBe(true);
    expect(component.report()?.sessionId).toBe('s2');
  });

  it('destroys chart instances without requiring Chart.js construction', () => {
    const destroyRadar = vi.fn(); const destroyBar = vi.fn();
    (component as any).radarChart = { destroy: destroyRadar };
    (component as any).barChart = { destroy: destroyBar };
    component.ngOnDestroy();
    expect(destroyRadar).toHaveBeenCalled();
    expect(destroyBar).toHaveBeenCalled();
  });
});