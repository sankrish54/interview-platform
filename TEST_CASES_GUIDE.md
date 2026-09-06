# Mock Interview Platform - Test Cases Reference Guide

## Overview
This document defines all recommended test cases for the Mock Interview Platform without implementing them. Developers should use this as a reference when creating new test cases.

**Created**: 2026-08-29  
**Status**: Test Case Definitions Only (NO CODE CHANGES)

---

## 1. AUTH SERVICE Tests

### 1.1 AuthService Tests (Already Exist ✅)
**File**: `backend/auth-service/src/test/java/com/interviewai/auth/service/AuthServiceTest.java`

**Existing Coverage**:
- ✅ registerNormalizesInputAndIssuesTokens
- ✅ registerRejectsDuplicateEmail
- ✅ loginRejectsMissingOrWrongPassword

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testLoginWithValidCredentials
   - Verify: Login succeeds with correct email/password
   - Expected: Returns accessToken, refreshToken, expiresIn
   - Scenario: Happy path login

2. testRefreshTokenGeneration
   - Verify: Refresh token can generate new access tokens
   - Expected: New accessToken issued, old token remains valid
   - Edge case: Token rotation

3. testRegisterWithBlankFields
   - Verify: Registration rejects empty email/password/name
   - Expected: IllegalArgumentException or ValidationException
   - Scenario: Input validation

4. testRegisterWithInvalidEmailFormat
   - Verify: Invalid email format is rejected
   - Expected: IllegalArgumentException
   - Scenario: Email validation

5. testPasswordHashingNotStoredPlaintext
   - Verify: Password is hashed using PasswordEncoder
   - Expected: Saved user has hashed password, not plaintext
   - Scenario: Security validation

6. testGetUserById
   - Verify: Retrieve user by ID
   - Expected: Returns User with matching ID
   - Scenario: User retrieval

7. testGetUserByIdNotFound
   - Verify: Non-existent user ID returns empty/null
   - Expected: Optional.empty() or null
   - Scenario: Error handling
```

---

### 1.2 JwtTokenProvider Tests (Already Exist ✅)
**File**: `backend/auth-service/src/test/java/com/interviewai/auth/security/JwtTokenProviderTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testTokenExpirationValidation
   - Verify: Expired tokens are rejected
   - Expected: validateToken returns false for expired tokens
   - Scenario: Security validation

2. testTokenWithInvalidSignature
   - Verify: Tokens with modified payload are rejected
   - Expected: validateToken returns false
   - Scenario: Security - tampering detection

3. testExtractUserIdFromToken
   - Verify: JWT claims are correctly extracted
   - Expected: getUserIdFromToken returns correct UUID
   - Scenario: Token parsing

4. testExtractRolesFromToken
   - Verify: User roles in JWT are correctly extracted
   - Expected: getUserRolesFromToken returns list of roles
   - Scenario: Authorization data

5. testAccessTokenExpiresBeforeRefreshToken
   - Verify: Access token expiration < refresh token expiration
   - Expected: accessTokenExpiry (60s) < refreshTokenExpiry (120s)
   - Scenario: Security best practice

6. testTokenGenerationIncludesAllRequiredClaims
   - Verify: Generated token has sub, iat, exp, roles
   - Expected: All standard JWT claims present
   - Scenario: JWT RFC compliance
```

---

### 1.3 AuthController Tests (Already Exist ✅)
**File**: `backend/auth-service/src/test/java/com/interviewai/auth/controller/AuthControllerTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testRegisterEndpointReturnsHttpCreated
   - Verify: POST /auth/register returns 201 Created
   - Expected: HTTP 201 status code
   - Endpoint: POST /auth/register

2. testLoginEndpointReturnsHttpOk
   - Verify: POST /auth/login returns 200 OK
   - Expected: HTTP 200 status code
   - Endpoint: POST /auth/login

3. testRefreshTokenEndpointReturnsNewToken
   - Verify: POST /auth/refresh returns new tokens
   - Expected: HTTP 200 with new accessToken
   - Endpoint: POST /auth/refresh

4. testRegisterWithMissingContentType
   - Verify: Missing Content-Type header handling
   - Expected: HTTP 400 Bad Request
   - Scenario: Request validation

5. testLoginEndpointWithDuplicateEmails
   - Verify: Login works correctly when multiple similar emails exist
   - Expected: Only exact match succeeds
   - Scenario: Edge case - email uniqueness

6. testAuthEndpointsRequireHttps
   - Verify: Protocol security requirement
   - Expected: HTTP redirects to HTTPS or rejected
   - Scenario: Security - HTTPS enforcement
```

---

### 1.4 GlobalExceptionHandler Tests (Auth Service)
**File**: `backend/auth-service/src/test/java/com/interviewai/auth/config/GlobalExceptionHandlerTest.java`

**Recommended Test Cases**:
```
TEST CASES TO CREATE:
1. testHandleIllegalArgumentException
   - Verify: IllegalArgumentException returns proper error response
   - Expected: HTTP 400 with error message and timestamp
   - Exception: IllegalArgumentException

2. testHandleValidationException
   - Verify: Validation errors return 400
   - Expected: HTTP 400 with field-level error details
   - Exception: ConstraintViolationException

3. testHandleBadCredentialsException
   - Verify: Auth failures return 401
   - Expected: HTTP 401 Unauthorized
   - Exception: BadCredentialsException

4. testHandleJwtException
   - Verify: JWT parsing errors return 401
   - Expected: HTTP 401 with "Invalid token" message
   - Exception: JwtException

5. testHandleDatabaseException
   - Verify: Database errors return 500
   - Expected: HTTP 500 Internal Server Error
   - Exception: DataAccessException

6. testErrorResponseIncludesTimestamp
   - Verify: All error responses include timestamp
   - Expected: Response has timestamp field
   - Scenario: Error response format

7. testErrorResponseIncludesPath
   - Verify: Error response includes request path
   - Expected: Response has path field
   - Scenario: Error traceability

8. testUnhandledExceptionReturnsGenericError
   - Verify: Unknown exceptions don't leak details
   - Expected: HTTP 500 with generic message
   - Scenario: Security - error message filtering
```

---

## 2. INTERVIEW SERVICE Tests

### 2.1 InterviewService Tests (Already Exist ✅)
**File**: `backend/interview-service/src/test/java/com/interviewai/interview/service/InterviewServiceTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testCreateInterviewWithValidData
   - Verify: New interview is created successfully
   - Expected: Interview object with generated ID
   - Data: title, description, difficulty, duration

2. testCreateInterviewWithMissingRequiredFields
   - Verify: Interview creation fails with missing fields
   - Expected: ValidationException or IllegalArgumentException
   - Scenario: Input validation

3. testGetInterviewById
   - Verify: Retrieve interview by ID
   - Expected: Returns Interview with matching ID
   - Scenario: Standard retrieval

4. testGetInterviewByIdNotFound
   - Verify: Non-existent interview ID returns empty
   - Expected: Optional.empty() or 404
   - Scenario: Not found handling

5. testUpdateInterviewDetails
   - Verify: Update title, description, difficulty
   - Expected: Interview updated, other fields unchanged
   - Scenario: Partial update

6. testListInterviewsByDifficulty
   - Verify: Filter interviews by difficulty level
   - Expected: Returns only matching difficulty interviews
   - Filter: EASY, MEDIUM, HARD

7. testListInterviewsByTopic
   - Verify: Filter interviews by topic/category
   - Expected: Returns interviews matching topic
   - Scenario: Search/filter

8. testDeleteInterview
   - Verify: Delete interview by ID
   - Expected: Interview removed from database
   - Scenario: Deletion

9. testDeleteInterviewInProgress
   - Verify: Cannot delete interview in progress
   - Expected: Exception or error response
   - Scenario: Business rule enforcement

10. testInterviewDurationValidation
    - Verify: Duration is positive integer
    - Expected: Reject duration <= 0
    - Scenario: Data validation
```

---

### 2.2 InterviewController Tests (Already Exist ✅)
**File**: `backend/interview-service/src/test/java/com/interviewai/interview/controller/InterviewControllerTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testGetAllInterviewsEndpoint
   - Verify: GET /interviews returns all interviews
   - Expected: HTTP 200 with array of interviews
   - Endpoint: GET /interviews

2. testCreateInterviewEndpoint
   - Verify: POST /interviews creates new interview
   - Expected: HTTP 201 Created with new interview
   - Endpoint: POST /interviews

3. testGetInterviewByIdEndpoint
   - Verify: GET /interviews/{id} returns specific interview
   - Expected: HTTP 200 with interview details
   - Endpoint: GET /interviews/{id}

4. testUpdateInterviewEndpoint
   - Verify: PUT /interviews/{id} updates interview
   - Expected: HTTP 200 with updated interview
   - Endpoint: PUT /interviews/{id}

5. testDeleteInterviewEndpoint
   - Verify: DELETE /interviews/{id} removes interview
   - Expected: HTTP 204 No Content
   - Endpoint: DELETE /interviews/{id}

6. testGetInterviewsByDifficultyEndpoint
   - Verify: GET /interviews?difficulty=EASY filters results
   - Expected: HTTP 200 with filtered interviews
   - Endpoint: GET /interviews?difficulty=EASY|MEDIUM|HARD

7. testInterviewControllerRequiresAuthentication
   - Verify: Endpoints require valid JWT token
   - Expected: HTTP 401 without token
   - Scenario: Security - auth requirement

8. testInvalidInterviewIdFormat
   - Verify: Invalid ID format returns error
   - Expected: HTTP 400 Bad Request
   - Scenario: Input validation
```

---

### 2.3 SessionServiceClient Tests (NOT TESTED ❌)
**File**: `backend/interview-service/src/main/java/com/interviewai/interview/service/SessionServiceClient.java`

**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testCreateSessionForInterview
   - Verify: Client calls session-service to create session
   - Expected: Returns Session object with ID
   - Mock: SessionService remote endpoint
   - Scenario: Service-to-service communication

2. testCreateSessionWithoutSessionService
   - Verify: Handles when session-service is unavailable
   - Expected: CircuitBreaker exception or retry
   - Scenario: Resilience - service unavailable

3. testSessionCreationTimeout
   - Verify: Handles timeout from session-service
   - Expected: Timeout exception after configured duration
   - Scenario: Timeout handling

4. testGetSessionDetails
   - Verify: Retrieve session from session-service
   - Expected: Returns Session with all details
   - Mock: Session retrieval endpoint
   - Scenario: Data retrieval

5. testEndSession
   - Verify: End session call propagates to session-service
   - Expected: Session marked as ended
   - Mock: Session update endpoint
   - Scenario: State transition

6. testSessionClientRetry
   - Verify: Retries failed requests to session-service
   - Expected: Succeeds after transient failure
   - Scenario: Resilience - retry logic

7. testSessionClientCircuitBreaker
   - Verify: Opens circuit after multiple failures
   - Expected: Fails fast without calling service
   - Scenario: Circuit breaker pattern
```

---

### 2.4 GlobalExceptionHandler (Interview Service)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testHandleInterviewNotFound
   - Expected: HTTP 404 with message
   - Exception: InterviewNotFoundException

2. testHandleInvalidInterviewData
   - Expected: HTTP 400 with validation details
   - Exception: ValidationException

3. testHandleSessionServiceUnavailable
   - Expected: HTTP 503 Service Unavailable
   - Exception: ServiceUnavailableException

4. testHandleInterviewAlreadyInProgress
   - Expected: HTTP 409 Conflict
   - Exception: IllegalStateException

5. testHandleExternalServiceTimeout
   - Expected: HTTP 504 Gateway Timeout
   - Exception: TimeoutException
```

---

## 3. SESSION SERVICE Tests

### 3.1 SessionWebSocketHandler Tests (CRITICAL - NOT TESTED ❌)
**File**: `backend/session-service/src/main/java/com/interviewai/session/websocket/SessionWebSocketHandler.java`

**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testWebSocketConnectionEstablished
   - Verify: WebSocket connection established successfully
   - Expected: Handler initialized, connection open
   - Scenario: Connection lifecycle

2. testReceiveMessageFromClient
   - Verify: Handler receives and processes messages
   - Expected: Message parsed and handled
   - Scenario: Message handling

3. testBroadcastMessageToAllClients
   - Verify: Message sent to one client broadcasted to all
   - Expected: All connected clients receive message
   - Scenario: Broadcasting

4. testSendPrivateMessage
   - Verify: Send message to specific user
   - Expected: Only target user receives message
   - Scenario: Targeted messaging

5. testWebSocketDisconnection
   - Verify: Handle client disconnect gracefully
   - Expected: Client removed from active sessions
   - Scenario: Disconnection handling

6. testReconnectAfterDisconnection
   - Verify: Reconnecting client resumes session
   - Expected: Previous session state restored
   - Scenario: Session recovery

7. testWebSocketErrorHandling
   - Verify: Handle invalid/malformed messages
   - Expected: Error response sent, connection remains open
   - Scenario: Error resilience

8. testConcurrentWebSocketConnections
   - Verify: Handle multiple concurrent connections
   - Expected: All connections independent and functional
   - Scenario: Concurrency - thread safety

9. testWebSocketMessageOrdering
   - Verify: Messages received in correct order
   - Expected: Message sequence preserved
   - Scenario: Message ordering

10. testWebSocketPingPong
    - Verify: Ping/pong heartbeat mechanism
    - Expected: Keeps connection alive
    - Scenario: Connection health monitoring

11. testWebSocketIdleConnectionTimeout
    - Verify: Idle connections timeout
    - Expected: Connection closed after inactivity
    - Scenario: Resource cleanup

12. testWebSocketMaxMessageSize
    - Verify: Reject messages exceeding size limit
    - Expected: HTTP 413 Payload Too Large
    - Scenario: DoS protection
```

---

### 3.2 SessionService Tests (Already Exist ✅)
**File**: `backend/session-service/src/test/java/com/interviewai/session/service/SessionServiceTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testCreateSessionForUser
   - Verify: Session created with user ID
   - Expected: Session object with ID, status ACTIVE
   - Scenario: Session creation

2. testGetSessionById
   - Verify: Retrieve session by ID
   - Expected: Returns Session with matching ID
   - Scenario: Retrieval

3. testUpdateSessionStatus
   - Verify: Update session status (ACTIVE -> COMPLETED)
   - Expected: Status changed, timestamp updated
   - Scenario: State transition

4. testEndSession
   - Verify: End session and record end time
   - Expected: Status COMPLETED, endTime set
   - Scenario: Session termination

5. testGetActiveSessionsForUser
   - Verify: Retrieve only active sessions
   - Expected: Returns only sessions with ACTIVE status
   - Scenario: Filtering

6. testSessionTimeout
   - Verify: Session auto-completes after timeout
   - Expected: Status COMPLETED, reason TIMEOUT
   - Scenario: Auto-expiry

7. testMultipleSessionsPerUser
   - Verify: User can have multiple sessions
   - Expected: Each session independent
   - Scenario: Multiple sessions

8. testAddMessageToSession
   - Verify: Add chat/log message to session
   - Expected: Message added with timestamp
   - Scenario: Session logging

9. testRetrieveSessionMessages
   - Verify: Get all messages in session
   - Expected: Returns messages in order
   - Scenario: Message retrieval

10. testSessionStartAndEndTimes
    - Verify: Start time <= end time always
    - Expected: Validation prevents end before start
    - Scenario: Data validation
```

---

### 3.3 SessionController Tests (Already Exist ✅)
**File**: `backend/session-service/src/test/java/com/interviewai/session/controller/SessionControllerTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testCreateSessionEndpoint
   - Verify: POST /sessions creates session
   - Expected: HTTP 201 Created
   - Endpoint: POST /sessions

2. testGetSessionEndpoint
   - Verify: GET /sessions/{id} returns session
   - Expected: HTTP 200 with session details
   - Endpoint: GET /sessions/{id}

3. testUpdateSessionEndpoint
   - Verify: PUT /sessions/{id} updates session
   - Expected: HTTP 200 with updated session
   - Endpoint: PUT /sessions/{id}

4. testEndSessionEndpoint
   - Verify: POST /sessions/{id}/end terminates session
   - Expected: HTTP 200, session status COMPLETED
   - Endpoint: POST /sessions/{id}/end

5. testGetUserSessionsEndpoint
   - Verify: GET /users/{userId}/sessions lists sessions
   - Expected: HTTP 200 with array of sessions
   - Endpoint: GET /users/{userId}/sessions

6. testAddMessageToSessionEndpoint
   - Verify: POST /sessions/{id}/messages adds message
   - Expected: HTTP 201 Created
   - Endpoint: POST /sessions/{id}/messages

7. testGetSessionMessagesEndpoint
   - Verify: GET /sessions/{id}/messages retrieves messages
   - Expected: HTTP 200 with array of messages
   - Endpoint: GET /sessions/{id}/messages

8. testSessionControllerRequiresAuthentication
   - Verify: All endpoints require valid JWT
   - Expected: HTTP 401 without token
    - Scenario: Security - auth requirement
```

---

### 3.4 WebSocketConfig Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testWebSocketConfigRegistersEndpoint
   - Verify: WebSocket endpoint registered at /ws
   - Expected: Endpoint accessible
   - Scenario: Configuration validation

2. testWebSocketAllowedOrigins
   - Verify: CORS configuration for WebSocket
   - Expected: Allowed origins configured
   - Scenario: CORS security

3. testWebSocketHandlerMapping
   - Verify: URL pattern mapped to correct handler
   - Expected: Messages routed to SessionWebSocketHandler
   - Scenario: Routing configuration

4. testWebSocketMessageBroker
   - Verify: Message broker configured
   - Expected: Pub/sub messaging works
   - Scenario: Messaging infrastructure
```

---

## 4. SCORING SERVICE Tests

### 4.1 ScoringService Tests (Already Exist ✅)
**File**: `backend/scoring-service/src/test/java/com/interviewai/scoring/service/ScoringServiceTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testScoreCodeAnswerSuccess
   - Verify: Code answer evaluated and scored
   - Expected: Returns Score with points and feedback
   - Scenario: Happy path scoring

2. testScoreCodeWithCompilationError
   - Verify: Code that doesn't compile gets error score
   - Expected: Score with 0 points, error message
   - Scenario: Error handling

3. testScoreCodeWithRuntimeError
   - Verify: Code with runtime error gets score
   - Expected: Score with 0 points, runtime error details
   - Scenario: Error handling

4. testScoreMultipleTestCases
   - Verify: Code tested against multiple test cases
   - Expected: Score based on passing test count
   - Scenario: Test-driven evaluation

5. testPartialCreditForPartialPass
   - Verify: Partial test pass gives partial credit
   - Expected: Score = (passingTests / totalTests) * maxPoints
   - Scenario: Grading logic

6. testScoreWithTimeLimit
   - Verify: Execution timeout returns timeout score
   - Expected: Score with 0 points, timeout error
   - Scenario: Resource limitation

7. testScoreMemoryLimitExceeded
   - Verify: Code exceeding memory limit
   - Expected: Score with error, memory exceeded message
   - Scenario: Resource limitation

8. testScoreWithDifferentLanguages
   - Verify: Score code in Java, Python, JavaScript
   - Expected: Correct language compilation/execution
   - Scenario: Multi-language support

9. testScoreOptimization
   - Verify: Bonus points for optimal solutions
   - Expected: Extra points for efficiency criteria
   - Scenario: Optimization evaluation

10. testScoreFeedbackGeneration
    - Verify: Meaningful feedback provided with score
    - Expected: Feedback explains why points deducted
    - Scenario: User feedback
```

---

### 4.2 PistonClient Tests (Already Exist ✅)
**File**: `backend/scoring-service/src/test/java/com/interviewai/scoring/service/PistonClientTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testPistonClientExecutesCode
   - Verify: Code execution via Piston API
   - Expected: Returns execution output
   - API: Piston code execution

2. testPistonClientSupportsMultipleLanguages
   - Verify: Can execute code in different languages
   - Expected: Works with Java, Python, JavaScript, etc.
   - Scenario: Language support

3. testPistonClientHandlesTimeout
   - Verify: Execution timeout returns error
   - Expected: TimeoutException or error status
   - Scenario: Timeout handling

4. testPistonClientHandlesCompilationError
   - Verify: Compilation errors returned properly
   - Expected: Error message with line/column info
   - Scenario: Error handling

5. testPistonClientHandlesRuntimeError
   - Verify: Runtime errors returned
   - Expected: Stack trace and error message
   - Scenario: Error handling

6. testPistonClientConnectionRetry
   - Verify: Retries on connection failure
   - Expected: Eventually succeeds or fails after retries
   - Scenario: Resilience

7. testPistonClientCircuitBreaker
   - Verify: Opens circuit after repeated failures
   - Expected: Fails fast without calling API
   - Scenario: Circuit breaker pattern

8. testPistonClientCaching
   - Verify: Cache execution results for identical input
   - Expected: Second call returns cached result
   - Scenario: Performance optimization

9. testPistonClientMemoryLimit
   - Verify: Memory-limited execution
   - Expected: Execution fails if exceeds limit
   - Scenario: Resource management

10. testPistonClientVersionInfo
    - Verify: Get supported language versions
    - Expected: Returns list of languages and versions
    - Scenario: Capability detection
```

---

### 4.3 QuestionGeneratorService Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testGenerateQuestion
   - Verify: Generate coding question from difficulty
   - Expected: Returns Question with title, description, tests
   - Input: Difficulty EASY|MEDIUM|HARD
   - Scenario: Question generation

2. testGenerateQuestionWithTopic
   - Verify: Generate question for specific topic
   - Expected: Returns question matching topic
   - Input: Topic (arrays, strings, graphs, etc.)
   - Scenario: Topic-based generation

3. testGenerateQuestionWithConstraints
   - Verify: Question respects constraints
   - Expected: Time limit, memory limit, languages match
   - Scenario: Constraint validation

4. testGeneratedQuestionHasValidTestCases
   - Verify: Generated test cases are valid
   - Expected: Test cases can be executed
   - Scenario: Test case validation

5. testGeneratedQuestionIsUnique
   - Verify: Same seed doesn't generate same question
   - Expected: Different questions for same difficulty
   - Scenario: Uniqueness validation

6. testQuestionDifficultyProgression
   - Verify: HARD questions harder than EASY
   - Expected: Difficulty metrics correlate with level
   - Scenario: Difficulty calibration

7. testGenerateQuestionWithSeed
   - Verify: Same seed generates same question
   - Expected: Reproducible generation
   - Scenario: Seeded randomization

8. testQuestionCacheForPopularTopics
   - Verify: Popular questions cached
   - Expected: Faster generation for cached questions
   - Scenario: Performance optimization
```

---

### 4.4 Judge0Client Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testJudge0SubmitCode
   - Verify: Submit code for evaluation
   - Expected: Returns submission ID
   - API: Judge0 submission endpoint
   - Scenario: Code submission

2. testJudge0GetSubmissionStatus
   - Verify: Get submission execution status
   - Expected: Returns status (pending, completed, etc.)
   - API: Judge0 submission status
   - Scenario: Status polling

3. testJudge0HandleCompilationError
   - Verify: Get compilation error details
   - Expected: Returns error message with location
   - Scenario: Error handling

4. testJudge0HandleWrongAnswer
   - Verify: Wrong answer detected
   - Expected: Returns test case that failed
   - Scenario: Test failure detection

5. testJudge0HandleTimeout
   - Verify: Code timeout detected
   - Expected: Returns timeout error
   - Scenario: Timeout detection

6. testJudge0SupportedLanguages
   - Verify: Get list of supported languages
   - Expected: Returns language IDs and names
   - Scenario: Capability detection

7. testJudge0LanguageSpecificFeatures
   - Verify: Language-specific compiler options
   - Expected: Handles language differences
   - Scenario: Multi-language support

8. testJudge0CircuitBreaker
   - Verify: Handles Judge0 unavailability
   - Expected: Circuit breaker opens, fails fast
   - Scenario: Resilience
```

---

### 4.5 OpenAiClient Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testOpenAiGenerateQuestion
   - Verify: Generate question using GPT
   - Expected: Returns question with description and examples
   - API: OpenAI completion endpoint
   - Scenario: AI-based generation

2. testOpenAiEvaluateAnswer
   - Verify: AI evaluates open-ended answer
   - Expected: Returns score and feedback
   - Scenario: AI evaluation

3. testOpenAiCodeReview
   - Verify: AI reviews code quality
   - Expected: Returns suggestions for improvement
   - Scenario: Code review

4. testOpenAiHandleTokenLimit
   - Verify: Handle prompt exceeding token limit
   - Expected: Truncate or reject request
   - Scenario: Token limit handling

5. testOpenAiRetryOnRateLimit
   - Verify: Retry when rate limited
   - Expected: Eventually succeeds after waiting
   - Scenario: Rate limit handling

6. testOpenAiCaching
   - Verify: Cache identical prompts
   - Expected: Faster response for repeated prompts
   - Scenario: Performance

7. testOpenAiCostTracking
   - Verify: Track API cost for billing
   - Expected: Log tokens used and cost
   - Scenario: Cost monitoring

8. testOpenAiFallback
   - Verify: Fallback when OpenAI unavailable
   - Expected: Use alternative method
   - Scenario: Graceful degradation
```

---

### 4.6 PdfQuestionService Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testParsePdfQuestion
   - Verify: Extract question from PDF
   - Expected: Returns question text and metadata
   - Input: PDF file
   - Scenario: PDF parsing

2. testPdfWithImages
   - Verify: Handle PDFs with embedded images
   - Expected: Image paths extracted or marked
   - Scenario: Rich content handling

3. testPdfWithTables
   - Verify: Extract table data from PDF
   - Expected: Table structure preserved
   - Scenario: Structured data extraction

4. testPdfPageExtraction
   - Verify: Extract specific pages from PDF
   - Expected: Returns only specified pages
   - Scenario: Partial extraction

5. testPdfTextEncoding
   - Verify: Handle different text encodings
   - Expected: Text correctly decoded
   - Scenario: Encoding handling

6. testPdfValidation
   - Verify: Validate PDF before processing
   - Expected: Reject invalid PDFs
   - Scenario: Input validation

7. testLargePdfHandling
   - Verify: Handle large PDFs efficiently
   - Expected: Extraction completes without timeout
   - Scenario: Performance

8. testPdfConversionToDtos
   - Verify: Convert PDF content to QuestionDTO
   - Expected: Returns properly formatted DTO
   - Scenario: Data transformation
```

---

### 4.7 ScoringController Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testSubmitCodeAnswerEndpoint
   - Verify: POST /score/submit submits answer
   - Expected: HTTP 202 Accepted (async)
   - Endpoint: POST /score/submit

2. testGetScoreResultEndpoint
   - Verify: GET /score/result/{submissionId} gets score
   - Expected: HTTP 200 with Score object
   - Endpoint: GET /score/result/{submissionId}

3. testSubscoreFeedbackEndpoint
   - Verify: GET /score/feedback/{submissionId} gets feedback
   - Expected: HTTP 200 with detailed feedback
   - Endpoint: GET /score/feedback/{submissionId}

4. testScoreControllerRequiresAuthentication
   - Verify: Endpoints require JWT token
   - Expected: HTTP 401 without token
   - Scenario: Security

5. testInvalidLanguageRejected
   - Verify: Unsupported language returns error
   - Expected: HTTP 400 Bad Request
   - Scenario: Input validation

6. testEmptyCodeRejected
   - Verify: Empty code submission rejected
   - Expected: HTTP 400 Bad Request
   - Scenario: Input validation

7. testLargeCodeRejected
   - Verify: Code exceeding size limit rejected
   - Expected: HTTP 413 Payload Too Large
   - Scenario: Resource protection
```

---

### 4.8 PdfQuestionController Tests (NOT TESTED ❌)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testUploadPdfEndpoint
   - Verify: POST /pdf/upload uploads PDF
   - Expected: HTTP 201 Created with question
   - Endpoint: POST /pdf/upload

2. testGetPdfQuestionsEndpoint
   - Verify: GET /pdf/questions lists PDF questions
   - Expected: HTTP 200 with question array
   - Endpoint: GET /pdf/questions

3. testDeletePdfQuestionEndpoint
   - Verify: DELETE /pdf/{id} removes question
   - Expected: HTTP 204 No Content
   - Endpoint: DELETE /pdf/{id}

4. testPdfUploadWithInvalidFile
   - Verify: Non-PDF file rejected
   - Expected: HTTP 400 Bad Request
   - Scenario: File validation

5. testPdfUploadFileSizeLimit
   - Verify: Oversized PDF rejected
   - Expected: HTTP 413 Payload Too Large
   - Scenario: Resource protection

6. testPdfControllerRequiresAuthentication
   - Verify: Endpoints require JWT token
   - Expected: HTTP 401 without token
   - Scenario: Security
```

---

### 4.9 GlobalExceptionHandler (Scoring Service)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testHandleCompilationException
   - Expected: HTTP 400 with compilation error details
   - Exception: CompilationException

2. testHandleRuntimeExecutionException
   - Expected: HTTP 400 with runtime error details
   - Exception: RuntimeExecutionException

3. testHandleTimeoutException
   - Expected: HTTP 504 Gateway Timeout
   - Exception: TimeoutException

4. testHandleExternalServiceException
   - Expected: HTTP 502 Bad Gateway
   - Exception: ExternalServiceException

5. testHandleFileProcessingException
   - Expected: HTTP 400 with file error details
   - Exception: FileProcessingException
```

---

## 5. REPORTING SERVICE Tests

### 5.1 ReportingService Tests (Already Exist ✅)
**File**: `backend/reporting-service/src/test/java/com/interviewai/reporting/service/ReportingServiceTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testGenerateUserInterviewReport
   - Verify: Generate report for user's interviews
   - Expected: Returns Report with statistics
   - Input: userId, dateRange (optional)
   - Scenario: Report generation

2. testReportIncludesCorrectStatistics
   - Verify: Report contains correct data
   - Expected: Correct counts, averages, trends
   - Scenario: Data accuracy

3. testReportGroupByDifficulty
   - Verify: Statistics grouped by difficulty
   - Expected: Separate stats for EASY/MEDIUM/HARD
   - Scenario: Data aggregation

4. testReportPerformanceTrends
   - Verify: Report shows performance over time
   - Expected: Trend data, improvement tracking
   - Scenario: Trend analysis

5. testReportComparisonWithPeers
   - Verify: Compare user performance with peers
   - Expected: Percentile ranking, average comparison
   - Scenario: Comparative analysis

6. testExportReportAsPdf
   - Verify: Generate PDF report
   - Expected: Returns PDF byte stream
   - Scenario: Export functionality

7. testExportReportAsCsv
   - Verify: Generate CSV report
   - Expected: Returns CSV formatted data
   - Scenario: Export functionality

8. testReportScheduling
   - Verify: Schedule automated report generation
   - Expected: Reports generated at scheduled time
   - Scenario: Automation

9. testReportCaching
   - Verify: Cache recently generated reports
   - Expected: Faster retrieval of cached reports
   - Scenario: Performance

10. testReportDataPrivacy
    - Verify: Report doesn't leak other users' data
    - Expected: Only user's own data included
    - Scenario: Security - data isolation
```

---

### 5.2 ReportController Tests (Already Exist ✅)
**File**: `backend/reporting-service/src/test/java/com/interviewai/reporting/controller/ReportControllerTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testGetUserReportEndpoint
   - Verify: GET /reports/user/{userId} returns report
   - Expected: HTTP 200 with Report object
   - Endpoint: GET /reports/user/{userId}

2. testGetReportByIdEndpoint
   - Verify: GET /reports/{reportId} returns report
   - Expected: HTTP 200 with Report object
   - Endpoint: GET /reports/{reportId}

3. testListUserReportsEndpoint
   - Verify: GET /reports/user/{userId}/list lists reports
   - Expected: HTTP 200 with array of reports
   - Endpoint: GET /reports/user/{userId}/list

4. testGenerateReportEndpoint
   - Verify: POST /reports/generate generates new report
   - Expected: HTTP 201 Created
   - Endpoint: POST /reports/generate

5. testExportReportAsJsonEndpoint
   - Verify: GET /reports/{id}/export?format=json
   - Expected: HTTP 200 with JSON report
   - Endpoint: GET /reports/{id}/export?format=json

6. testExportReportAsPdfEndpoint
   - Verify: GET /reports/{id}/export?format=pdf
   - Expected: HTTP 200 with PDF file
   - Endpoint: GET /reports/{id}/export?format=pdf

7. testReportControllerRequiresAuthentication
   - Verify: Endpoints require JWT token
   - Expected: HTTP 401 without token
   - Scenario: Security

8. testCanOnlyViewOwnReport
   - Verify: User cannot view other user's report
   - Expected: HTTP 403 Forbidden
   - Scenario: Security - authorization

9. testReportDateRangeFiltering
   - Verify: GET /reports/user/{userId}?from=X&to=Y
   - Expected: HTTP 200 with filtered reports
   - Scenario: Filtering
```

---

### 5.3 GlobalExceptionHandler (Reporting Service)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testHandleReportGenerationException
   - Expected: HTTP 500 with error message
   - Exception: ReportGenerationException

2. testHandleUnauthorizedAccess
   - Expected: HTTP 403 Forbidden
   - Exception: AccessDeniedException

3. testHandleReportNotFound
   - Expected: HTTP 404 Not Found
   - Exception: ReportNotFoundException

4. testHandleInvalidDateRange
   - Expected: HTTP 400 Bad Request
   - Exception: InvalidDateRangeException

5. testHandleExportException
   - Expected: HTTP 500 with error details
   - Exception: ExportException
```

---

## 6. API GATEWAY Tests

### 6.1 FallbackController Tests (Already Exist ✅)
**File**: `backend/api-gateway/src/test/java/com/interviewai/gateway/FallbackControllerTest.java`

**Recommended Additional Test Cases**:
```
TEST CASES TO CREATE:
1. testFallbackWhenAuthServiceDown
   - Verify: Fallback response when auth-service unavailable
   - Expected: HTTP 503 with fallback message
   - Scenario: Service unavailable

2. testFallbackWhenInterviewServiceDown
   - Verify: Fallback response when interview-service unavailable
   - Expected: HTTP 503 with fallback message
   - Scenario: Service unavailable

3. testFallbackWhenScoringServiceDown
   - Verify: Fallback response when scoring-service unavailable
   - Expected: HTTP 503 with fallback message
   - Scenario: Service unavailable

4. testFallbackWhenSessionServiceDown
   - Verify: Fallback response when session-service unavailable
   - Expected: HTTP 503 with fallback message
   - Scenario: Service unavailable

5. testFallbackWhenReportingServiceDown
   - Verify: Fallback response when reporting-service unavailable
   - Expected: HTTP 503 with fallback message
   - Scenario: Service unavailable

6. testGatewayTimeoutFallback
   - Verify: Timeout to service triggers fallback
   - Expected: HTTP 504 Gateway Timeout
   - Scenario: Timeout handling

7. testCircuitBreakerFallback
   - Verify: Circuit breaker opens and uses fallback
   - Expected: Fallback response returned
   - Scenario: Circuit breaker pattern

8. testFallbackIncludesRetryAfterHeader
   - Verify: Fallback response includes Retry-After
   - Expected: Header present and reasonable value
   - Scenario: Client guidance

9. testGatewayRoutingToCorrectService
   - Verify: Requests routed to correct service
   - Expected: /auth/* -> auth-service, /interview/* -> interview-service
   - Scenario: Routing verification

10. testGatewayLoadBalancing
    - Verify: Multiple service instances load balanced
    - Expected: Requests distributed across instances
    - Scenario: Load balancing
```

---

## 7. FRONTEND Tests (Angular)

### 7.1 Setup Status
**Framework**: Angular 22  
**Test Runner**: Vitest 4.0.8  
**Status**: No test files created yet

### 7.2 App Component Tests (NOT TESTED ❌)
**File**: `mock-interview-frontend/src/app/app.ts`

**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testAppComponentInitializes
   - Verify: App component loads successfully
   - Expected: Component renders without errors
   - Scenario: Initialization

2. testAppRouterInitializes
   - Verify: Router configured and loads
   - Expected: Routes defined and accessible
   - Scenario: Routing setup

3. testAppNavigatesToLogin
   - Verify: Unauthenticated users redirected to login
   - Expected: Login component displayed
   - Scenario: Auth flow

4. testAppNavigatesToDashboard
   - Verify: Authenticated users see dashboard
   - Expected: Dashboard component displayed
   - Scenario: Auth flow

5. testAppResponsiveDesign
   - Verify: Layout responsive on mobile/tablet
   - Expected: Components render correctly at different sizes
   - Scenario: Responsive design
```

---

### 7.3 Authentication Service Tests (NOT TESTED ❌)
**Test Cases to Create** (if service exists):
```
TEST CASES TO CREATE:
1. testLoginUser
   - Verify: User login successful
   - Expected: Returns access token
   - Scenario: Authentication

2. testLogoutUser
   - Verify: User logout clears session
   - Expected: Access token removed
   - Scenario: Session management

3. testRefreshToken
   - Verify: Refresh token generates new access token
   - Expected: New access token received
   - Scenario: Token refresh

4. testGetCurrentUser
   - Verify: Get authenticated user details
   - Expected: Returns User object
   - Scenario: User info

5. testIsAuthenticated
   - Verify: Check if user logged in
   - Expected: Returns true/false
   - Scenario: Auth state

6. testTokenPersistence
   - Verify: Token persisted in local/session storage
   - Expected: Token survives page refresh
   - Scenario: Persistence
```

---

### 7.4 Interview Service Tests (Frontend)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testGetAllInterviews
   - Verify: Fetch all interviews from API
   - Expected: Returns Observable of Interview[]
   - Scenario: Data retrieval

2. testGetInterviewById
   - Verify: Fetch specific interview
   - Expected: Returns Observable of Interview
   - Scenario: Data retrieval

3. testCreateInterview
   - Verify: Create new interview
   - Expected: Returns Observable of Interview
   - Scenario: Data creation

4. testUpdateInterview
   - Verify: Update interview
   - Expected: Returns Observable of Interview
   - Scenario: Data update

5. testDeleteInterview
   - Verify: Delete interview
   - Expected: Returns Observable<void>
   - Scenario: Data deletion

6. testHandleApiError
   - Verify: Handle API errors gracefully
   - Expected: Error observable or error message
   - Scenario: Error handling
```

---

### 7.5 WebSocket Service Tests (Frontend)
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testConnectToWebSocket
   - Verify: WebSocket connection established
   - Expected: Connected to /ws endpoint
   - Scenario: Connection

2. testReceiveMessage
   - Verify: Receive message from WebSocket
   - Expected: Message emitted to subscribers
   - Scenario: Message handling

3. testSendMessage
   - Verify: Send message through WebSocket
   - Expected: Message delivered to server
   - Scenario: Message sending

4. testWebSocketDisconnect
   - Verify: Graceful disconnection
   - Expected: Connection closed cleanly
   - Scenario: Disconnection

5. testWebSocketReconnect
   - Verify: Automatic reconnection on disconnect
   - Expected: Reconnects after failure
   - Scenario: Resilience

6. testWebSocketHeartbeat
   - Verify: Heartbeat keeps connection alive
   - Expected: Connection remains open
   - Scenario: Health monitoring
```

---

### 7.6 Interview Component Tests
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testInterviewListDisplaysInterviews
   - Verify: Interview list component displays data
   - Expected: All interviews rendered
   - Scenario: Display

2. testInterviewCardClickNavigatesDetails
   - Verify: Clicking interview card navigates
   - Expected: Interview details page displayed
   - Scenario: Navigation

3. testInterviewFilterByDifficulty
   - Verify: Filter interviews by difficulty
   - Expected: Only matching interviews displayed
   - Scenario: Filtering

4. testInterviewSearchFunctionality
   - Verify: Search interviews by keyword
   - Expected: Matching interviews displayed
   - Scenario: Search

5. testStartInterviewButton
   - Verify: Start interview button creates session
   - Expected: Redirects to interview session
   - Scenario: Session creation

6. testInterviewDetailComponent
   - Verify: Display interview details
   - Expected: All fields rendered correctly
   - Scenario: Display
```

---

### 7.7 Code Editor Component Tests
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testCodeEditorInitializes
   - Verify: Monaco editor initialized
   - Expected: Editor rendered and usable
   - Scenario: Initialization

2. testSyntaxHighlighting
   - Verify: Code syntax highlighting works
   - Expected: Keywords/strings highlighted
   - Scenario: Syntax highlighting

3. testLanguageSelection
   - Verify: Change language changes syntax highlighting
   - Expected: Highlighting matches selected language
   - Scenario: Language switching

4. testCodeFormatting
   - Verify: Format code button works
   - Expected: Code properly formatted
   - Scenario: Formatting

5. testCodeCompletion
   - Verify: Code completion suggestions appear
   - Expected: Suggestions relevant to code
   - Scenario: IDE features

6. testThemeToggle
   - Verify: Toggle between dark/light themes
   - Expected: Editor theme changes
   - Scenario: UI customization
```

---

### 7.8 Session Component Tests
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testInterviewSessionStart
   - Verify: Interview session starts successfully
   - Expected: Timer, code editor, question displayed
   - Scenario: Session initialization

2. testInterviewTimer
   - Verify: Timer counts down correctly
   - Expected: Timer decrements by 1 second
   - Scenario: Timer functionality

3. testInterviewTimeExpired
   - Verify: Session ends when time expires
   - Expected: Submit button disabled, results shown
   - Scenario: Time limit

4. testSubmitCodeAnswer
   - Verify: Submit code for scoring
   - Expected: Redirects to results page
   - Scenario: Code submission

5. testSessionAutoSave
   - Verify: Code saved periodically
   - Expected: Code persisted on server
   - Scenario: Auto-save

6. testAbortInterview
   - Verify: User can abort interview
   - Expected: Session ends, results partial/zero
   - Scenario: Abort handling

7. testInterviewWebSocketIntegration
   - Verify: Real-time updates via WebSocket
   - Expected: Updates received and displayed
   - Scenario: Real-time features

8. testConcurrentEditorUpdates
   - Verify: Multiple users see each other's code
   - Expected: Live code updates
   - Scenario: Collaboration
```

---

### 7.9 Results Component Tests
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testDisplayScoreResult
   - Verify: Show score and feedback
   - Expected: Score, feedback, and stats displayed
   - Scenario: Results display

2. testDisplayTestCaseResults
   - Verify: Show which test cases passed/failed
   - Expected: Test case details shown
   - Scenario: Test results

3. testDisplayPerformanceMetrics
   - Verify: Show execution time, memory used
   - Expected: Metrics displayed
   - Scenario: Performance data

4. testDisplayCodeReview
   - Verify: Show AI code review feedback
   - Expected: Review comments displayed
   - Scenario: Feedback display

5. testExportResultsAsPdf
   - Verify: Export results to PDF
   - Expected: PDF generated and downloaded
   - Scenario: Export

6. testRetryInterview
   - Verify: Retry same interview
   - Expected: New session created
   - Scenario: Retry flow

7. testNextInterviewButton
   - Verify: Start next interview
   - Expected: New interview selected
   - Scenario: Navigation
```

---

### 7.10 Dashboard Component Tests
**Test Cases to Create**:
```
TEST CASES TO CREATE:
1. testDashboardDisplaysUserStats
   - Verify: Show user statistics
   - Expected: Stats displayed correctly
   - Scenario: Data display

2. testDashboardDisplaysCharts
   - Verify: Charts render correctly
   - Expected: Chart.js charts displayed
   - Scenario: Visualization

3. testDashboardFilterByTimeRange
   - Verify: Filter stats by time period
   - Expected: Stats updated for selected range
   - Scenario: Filtering

4. testDashboardProgressBar
   - Verify: Show progress/completion
   - Expected: Progress bar renders correctly
   - Scenario: Progress tracking

5. testDashboardRecommendations
   - Verify: Show recommended interviews
   - Expected: Recommendations displayed
   - Scenario: Recommendations

6. testDashboardResponsive
   - Verify: Dashboard responsive on mobile
   - Expected: Renders correctly at small sizes
   - Scenario: Responsive design
```

---

## Summary Statistics

| Component | Total Tests | Existing | Missing | Coverage |
|-----------|------------|----------|---------|----------|
| **Auth Service** | 10 | 4 | 6 | 40% |
| **Interview Service** | 20 | 2 | 18 | 10% |
| **Session Service** | 25 | 2 | 23 | 8% |
| **Scoring Service** | 45 | 2 | 43 | 4% |
| **Reporting Service** | 20 | 2 | 18 | 10% |
| **API Gateway** | 10 | 1 | 9 | 10% |
| **Frontend** | 60 | 0 | 60 | 0% |
| **TOTAL** | **190** | **13** | **177** | **7%** |

---

## Test Case Priorities

### Phase 1: Critical Path (Weeks 1-2)
- SessionWebSocketHandler (real-time communication)
- External API Clients (Judge0, OpenAI, Piston)
- PDF Question Service
- GlobalExceptionHandlers (all services)

### Phase 2: Core Functionality (Weeks 3-4)
- Service-to-service integration tests
- SecurityConfig validation (all services)
- Controller endpoint tests (remaining)
- Frontend component tests

### Phase 3: Quality & Performance (Weeks 5+)
- Load testing
- Performance optimization tests
- End-to-end integration tests
- Accessibility tests (frontend)

---

**Document Version**: 1.0  
**Last Updated**: 2026-08-29  
**Status**: REFERENCE DOCUMENT - No Code Changes Made
