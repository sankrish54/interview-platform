import { DashboardComponent } from './dashboard.component';
import { of, throwError } from 'rxjs';

describe('DashboardComponent', () => {
  let service: any; let component: DashboardComponent;
  const auth = { user: () => ({ fullName: 'Demo Engineer' }) } as any;
  beforeEach(() => {
    service = {
      getDashboardStats: vi.fn(() => of({ data: { totalInterviews: 4, completedInterviews: 3, averageScore: 82, improvementPercent: 8, streakDays: 2 } })),
      getInterviews: vi.fn(() => of({ content: [{ id: '1', type: 'CODING' }, { id: '2', type: 'DESIGN' }] }))
    };
    component = new DashboardComponent(auth, service);
  });

  it('loads stats and interviews and computes round counts', () => {
    component.loadDashboard();
    expect(component.stats().averageScore).toBe(82);
    expect(component.interviews()).toHaveLength(2);
    expect(component.codingCount()).toBe(1);
    expect(component.designCount()).toBe(1);
    expect(component.loading()).toBe(false);
  });

  it('marks stats failures while retaining an empty interview list', () => {
    service.getDashboardStats.mockReturnValue(throwError(() => new Error('offline')));
    service.getInterviews.mockReturnValue(throwError(() => new Error('offline')));
    component.loadDashboard();
    expect(component.apiError()).toBe(true);
    expect(component.loading()).toBe(false);
    expect(component.interviews()).toEqual([]);
  });

  it('formats interview labels and safely draws only when a canvas exists', () => {
    expect(component.getTypeIcon('MIXED')).toBe('⚡');
    expect(component.getTypeIcon('OTHER')).toBe('📋');
    expect(component.getModeLabel('AI')).toBe('🤖 AI');
    component.drawProgressRing();
  });
});