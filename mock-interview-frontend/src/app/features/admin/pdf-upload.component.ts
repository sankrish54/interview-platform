import { Component, signal } from '@angular/core';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

interface PdfSource { filename: string; count: number; }
interface ExtractedQ { id: number; title: string; questionType: string; difficulty: string; category: string; tags: string; }

@Component({
  selector: 'app-pdf-upload',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './pdf-upload.component.html',
  styleUrl: './pdf-upload.component.css'
})
export class PdfUploadComponent {
  uploading   = signal(false);
  uploadPct   = signal(0);
  dragOver    = signal(false);
  result      = signal<any>(null);
  error       = signal('');
  sources     = signal<PdfSource[]>([]);
  totalCount  = signal(0);
  loadingSrc  = signal(false);
  preview     = signal<ExtractedQ[]>([]);

  constructor(private http: HttpClient) { this.loadSources(); }

  onDragOver(e: DragEvent)  { e.preventDefault(); this.dragOver.set(true);  }
  onDragLeave()             { this.dragOver.set(false); }
  onDrop(e: DragEvent)      { e.preventDefault(); this.dragOver.set(false); const f = e.dataTransfer?.files[0]; if (f) this.upload(f); }
  onFileSelected(e: Event)  { const f = (e.target as HTMLInputElement).files?.[0]; if (f) this.upload(f); (e.target as HTMLInputElement).value = ''; }

  upload(file: File): void {
    if (!file.name.toLowerCase().endsWith('.pdf')) { this.error.set('Only PDF files accepted.'); return; }
    if (file.size > 20 * 1024 * 1024)             { this.error.set('Max 20 MB allowed.');       return; }
    this.error.set(''); this.result.set(null); this.preview.set([]);
    this.uploading.set(true); this.uploadPct.set(5);
    const form = new FormData();
    form.append('file', file);
    this.http.post<any>('/api/scoring/pdf/upload', form, { reportProgress: true, observe: 'events' }).subscribe({
      next: ev => {
        if (ev.type === HttpEventType.UploadProgress && ev.total)
          this.uploadPct.set(Math.min(60, Math.round((ev.loaded / ev.total) * 60)));
        else if (ev.type === HttpEventType.Response) {
          this.uploading.set(false); this.uploadPct.set(100);
          this.result.set(ev.body);
          if (ev.body?.questions?.length) this.preview.set(ev.body.questions);
          this.loadSources();
        }
      },
      error: err => { this.uploading.set(false); this.error.set(err?.error?.error ?? 'Upload failed.'); }
    });
  }

  loadSources(): void {
    this.loadingSrc.set(true);
    this.http.get<PdfSource[]>('/api/scoring/pdf/sources').subscribe({
      next: s => { this.sources.set(s); this.totalCount.set(s.reduce((a, x) => a + x.count, 0)); this.loadingSrc.set(false); },
      error: () => this.loadingSrc.set(false)
    });
  }

  deleteSource(filename: string): void {
    if (!confirm(`Delete all questions from "${filename}"?`)) return;
    this.http.delete(`/api/scoring/pdf/sources/${encodeURIComponent(filename)}`).subscribe({
      next: () => this.loadSources(),
      error: () => this.error.set('Delete failed.')
    });
  }

  diffClass(d: string) { return d === 'EASY' ? 'easy' : d === 'HARD' ? 'hard' : 'medium'; }
}
