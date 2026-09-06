import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { InterviewService } from './interview.service';

interface Interview {
  id: string;
  title: string;
  difficulty: string;
  duration: number;
  questions: Question[];
}

interface Question {
  id: string;
  text: string;
  testCases: TestCase[];
}

interface TestCase {
  input: string;
  expectedOutput: string;
}

describe('InterviewService', () => {
  let service: InterviewService;
  let httpMock: HttpTestingController;
  const apiUrl = '/api/interviews';

  const mockInterviews: Interview[] = [
    {
      id: '1',
      title: 'Array Problems',
      difficulty: 'EASY',
      duration: 30,
      questions: [
        {
          id: 'q1',
          text: 'Find duplicate elements',
          testCases: [
            { input: '[1,2,2,3]', expectedOutput: '[2]' }
          ]
        }
      ]
    }
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [InterviewService]
    });

    service = TestBed.inject(InterviewService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should get all interviews', () => {
    service.getInterviews().subscribe(interviews => {
      expect(interviews.length).toBe(1);
      expect(interviews[0].title).toBe('Array Problems');
    });

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mockInterviews);
  });

  it('should get interview by ID', () => {
    const interviewId = '1';

    service.getInterviewById(interviewId).subscribe(interview => {
      expect(interview.id).toBe('1');
      expect(interview.title).toBe('Array Problems');
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}`);
    expect(req.request.method).toBe('GET');
    req.flush(mockInterviews[0]);
  });

  it('should get interview questions', () => {
    const interviewId = '1';
    const mockQuestions = mockInterviews[0].questions;

    service.getQuestions(interviewId).subscribe(questions => {
      expect(questions.length).toBe(1);
      expect(questions[0].text).toContain('duplicate');
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/questions`);
    req.flush(mockQuestions);
  });

  it('should get question by ID', () => {
    const interviewId = '1';
    const questionId = 'q1';

    service.getQuestion(interviewId, questionId).subscribe(question => {
      expect(question.id).toBe('q1');
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/questions/${questionId}`);
    req.flush(mockInterviews[0].questions[0]);
  });

  it('should create new interview', () => {
    const newInterview: Interview = {
      id: '2',
      title: 'Tree Problems',
      difficulty: 'MEDIUM',
      duration: 45,
      questions: []
    };

    service.createInterview(newInterview).subscribe(created => {
      expect(created.id).toBe('2');
      expect(created.title).toBe('Tree Problems');
    });

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('POST');
    req.flush(newInterview);
  });

  it('should update interview', () => {
    const interviewId = '1';
    const updated = { ...mockInterviews[0], title: 'Updated Title' };

    service.updateInterview(interviewId, updated).subscribe(result => {
      expect(result.title).toBe('Updated Title');
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}`);
    expect(req.request.method).toBe('PUT');
    req.flush(updated);
  });

  it('should delete interview', () => {
    const interviewId = '1';

    service.deleteInterview(interviewId).subscribe(() => {
      expect(true).toBe(true);
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}`);
    expect(req.request.method).toBe('DELETE');
    req.flush({});
  });

  it('should filter interviews by difficulty', () => {
    service.getInterviews().subscribe(interviews => {
      const easyInterviews = service.filterByDifficulty(interviews, 'EASY');
      expect(easyInterviews.every(i => i.difficulty === 'EASY')).toBe(true);
    });

    const req = httpMock.expectOne(apiUrl);
    req.flush(mockInterviews);
  });

  it('should sort interviews by duration', () => {
    service.getInterviews().subscribe(interviews => {
      const sorted = service.sortByDuration(interviews);
      for (let i = 0; i < sorted.length - 1; i++) {
        expect(sorted[i].duration).toBeLessThanOrEqual(sorted[i + 1].duration);
      }
    });

    const req = httpMock.expectOne(apiUrl);
    req.flush(mockInterviews);
  });

  it('should search interviews by keyword', () => {
    service.getInterviews().subscribe(interviews => {
      const results = service.searchInterviews(interviews, 'Array');
      expect(results[0].title).toContain('Array');
    });

    const req = httpMock.expectOne(apiUrl);
    req.flush(mockInterviews);
  });

  it('should get test cases for question', () => {
    const interviewId = '1';
    const questionId = 'q1';

    service.getTestCases(interviewId, questionId).subscribe(testCases => {
      expect(testCases.length).toBeGreaterThan(0);
      expect(testCases[0].input).toBeTruthy();
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/questions/${questionId}/testcases`);
    req.flush(mockInterviews[0].questions[0].testCases);
  });

  it('should validate code against test cases', () => {
    const code = 'return [2];';
    const testCases = mockInterviews[0].questions[0].testCases;

    service.validateCode(code, testCases).subscribe(result => {
      expect(result.passed).toBeDefined();
    });

    const req = httpMock.expectOne('/api/validate');
    expect(req.request.method).toBe('POST');
    req.flush({ passed: 1, total: 1 });
  });

  it('should get interview statistics', () => {
    const interviewId = '1';

    service.getInterviewStats(interviewId).subscribe(stats => {
      expect(stats.totalQuestions).toBeDefined();
      expect(stats.difficulty).toBeTruthy();
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/stats`);
    req.flush({ totalQuestions: 1, difficulty: 'EASY', averageDuration: 10 });
  });

  it('should start interview session', () => {
    const interviewId = '1';

    service.startSession(interviewId).subscribe(session => {
      expect(session.id).toBeTruthy();
      expect(session.status).toBe('ACTIVE');
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/start`);
    expect(req.request.method).toBe('POST');
    req.flush({ id: 'session-1', status: 'ACTIVE', startTime: new Date() });
  });

  it('should end interview session', () => {
    const sessionId = 'session-1';

    service.endSession(sessionId).subscribe(result => {
      expect(result.status).toBe('COMPLETED');
    });

    const req = httpMock.expectOne(`/api/sessions/${sessionId}/end`);
    expect(req.request.method).toBe('POST');
    req.flush({ status: 'COMPLETED', endTime: new Date() });
  });

  it('should submit code solution', () => {
    const submission = {
      sessionId: 'session-1',
      questionId: 'q1',
      code: 'solution code',
      language: 'java'
    };

    service.submitCode(submission).subscribe(result => {
      expect(result.id).toBeTruthy();
      expect(result.status).toBe('SUBMITTED');
    });

    const req = httpMock.expectOne('/api/submissions');
    expect(req.request.method).toBe('POST');
    req.flush({ id: 'sub-1', status: 'SUBMITTED', timestamp: new Date() });
  });

  it('should get submission result', () => {
    const submissionId = 'sub-1';

    service.getSubmissionResult(submissionId).subscribe(result => {
      expect(result.id).toBe('sub-1');
      expect(result.score).toBeDefined();
    });

    const req = httpMock.expectOne(`/api/submissions/${submissionId}`);
    req.flush({ id: 'sub-1', score: 100, status: 'PASSED' });
  });

  it('should cache interview data', () => {
    service.getInterviews().subscribe(() => {
      const cached = service.getCachedInterview('1');
      expect(cached).toBeTruthy();
    });

    const req = httpMock.expectOne(apiUrl);
    req.flush(mockInterviews);
  });

  it('should clear cache', () => {
    service.getInterviews().subscribe(() => {
      service.clearCache();
      const cached = service.getCachedInterview('1');
      expect(cached).toBeFalsy();
    });

    const req = httpMock.expectOne(apiUrl);
    req.flush(mockInterviews);
  });

  it('should report technical issue', () => {
    const issue = {
      sessionId: 'session-1',
      type: 'CODE_EXECUTION',
      description: 'Code runner timed out'
    };

    service.reportIssue(issue).subscribe(result => {
      expect(result.status).toBe('REPORTED');
    });

    const req = httpMock.expectOne('/api/issues');
    req.flush({ id: 'issue-1', status: 'REPORTED' });
  });

  it('should get interview recommendations', () => {
    service.getRecommendations().subscribe(recommendations => {
      expect(Array.isArray(recommendations)).toBe(true);
      expect(recommendations.length).toBeGreaterThan(0);
    });

    const req = httpMock.expectOne(`${apiUrl}/recommendations`);
    req.flush(mockInterviews);
  });

  it('should get trending interviews', () => {
    service.getTrendingInterviews().subscribe(interviews => {
      expect(Array.isArray(interviews)).toBe(true);
    });

    const req = httpMock.expectOne(`${apiUrl}/trending`);
    req.flush(mockInterviews);
  });

  it('should get user interview history', () => {
    service.getUserHistory().subscribe(history => {
      expect(Array.isArray(history)).toBe(true);
    });

    const req = httpMock.expectOne('/api/my-interviews');
    req.flush([]);
  });

  it('should bookmark interview', () => {
    const interviewId = '1';

    service.bookmarkInterview(interviewId).subscribe(result => {
      expect(result.bookmarked).toBe(true);
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/bookmark`);
    expect(req.request.method).toBe('POST');
    req.flush({ bookmarked: true });
  });

  it('should unbookmark interview', () => {
    const interviewId = '1';

    service.unbookmarkInterview(interviewId).subscribe(result => {
      expect(result.bookmarked).toBe(false);
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/bookmark`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ bookmarked: false });
  });

  it('should rate interview', () => {
    const interviewId = '1';
    const rating = 5;

    service.rateInterview(interviewId, rating).subscribe(result => {
      expect(result.averageRating).toBeDefined();
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/rate`);
    req.flush({ averageRating: 4.5, totalRatings: 10 });
  });

  it('should add comment to interview', () => {
    const interviewId = '1';
    const comment = 'Great interview!';

    service.addComment(interviewId, comment).subscribe(result => {
      expect(result.id).toBeTruthy();
    });

    const req = httpMock.expectOne(`${apiUrl}/${interviewId}/comments`);
    expect(req.request.method).toBe('POST');
    req.flush({ id: 'comment-1', text: comment, timestamp: new Date() });
  });
});
