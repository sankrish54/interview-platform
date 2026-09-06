import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PdfUploadComponent } from './pdf-upload.component';

describe('PdfUploadComponent', () => {
  let component: PdfUploadComponent; let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    component = new PdfUploadComponent(TestBed.inject(HttpClient));
    http.expectOne('/api/scoring/pdf/sources').flush([]);
  });
  afterEach(() => http.verify());

  it('loads sources and calculates the total question count', () => {
    component.loadSources();
    const request = http.expectOne('/api/scoring/pdf/sources');
    request.flush([{ filename: 'java.pdf', count: 3 }, { filename: 'spring.pdf', count: 2 }]);
    expect(component.sources()).toHaveLength(2);
    expect(component.totalCount()).toBe(5);
    expect(component.loadingSrc()).toBe(false);
  });

  it('rejects non-PDF and oversized files before making an upload request', () => {
    component.upload(new File(['x'], 'notes.txt'));
    expect(component.error()).toBe('Only PDF files accepted.');
    component.upload(new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'large.pdf'));
    expect(component.error()).toBe('Max 20 MB allowed.');
  });

  it('tracks upload progress, stores response questions, and reloads sources', () => {
    component.upload(new File(['pdf'], 'questions.pdf', { type: 'application/pdf' }));
    const upload = http.expectOne('/api/scoring/pdf/upload');
    upload.event({ type: HttpEventType.UploadProgress, loaded: 50, total: 100 });
    expect(component.uploadPct()).toBe(30);
    upload.event({ type: HttpEventType.Response, body: { questions: [{ id: 1 }], count: 1 } } as any);
    expect(component.uploading()).toBe(false);
    expect(component.uploadPct()).toBe(100);
    expect(component.preview()).toEqual([{ id: 1 }]);
    http.expectOne('/api/scoring/pdf/sources').flush([]);
  });

  it('deletes an encoded source only after confirmation and maps difficulty classes', () => {
    vi.stubGlobal('confirm', vi.fn(() => false));
    component.deleteSource('java interview.pdf');
    http.expectNone('/api/scoring/pdf/sources/java%20interview.pdf');
    expect(component.diffClass('EASY')).toBe('easy');
    expect(component.diffClass('HARD')).toBe('hard');
    expect(component.diffClass('MEDIUM')).toBe('medium');
    vi.unstubAllGlobals();
  });
});