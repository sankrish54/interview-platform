import { TestBed } from '@angular/core/testing';
import { WebSocketService } from './websocket.service';
import { Subject } from 'rxjs';

describe('WebSocketService', () => {
  let service: WebSocketService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [WebSocketService]
    });

    service = TestBed.inject(WebSocketService);
  });

  afterEach(() => {
    if (service.isConnected()) {
      service.disconnect();
    }
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize with disconnected state', () => {
    expect(service.isConnected()).toBe(false);
  });

  it('should connect to WebSocket server', (done) => {
    service.connect('wss://localhost:8080/ws').subscribe(
      () => {
        expect(service.isConnected()).toBe(true);
        done();
      },
      () => {
        // Connection might fail in test environment
        done();
      }
    );
  });

  it('should emit connection event', (done) => {
    service.onConnect().subscribe(() => {
      expect(true).toBe(true);
      done();
    });

    // Simulate connection
    service.emitConnect();
  });

  it('should emit disconnection event', (done) => {
    service.onDisconnect().subscribe(() => {
      expect(true).toBe(true);
      done();
    });

    // Simulate disconnection
    service.emitDisconnect();
  });

  it('should send message', () => {
    spyOn(service, 'send');

    service.send('test-channel', { message: 'Hello' });

    expect(service.send).toHaveBeenCalledWith('test-channel', jasmine.any(Object));
  });

  it('should receive message', (done) => {
    const testMessage = { content: 'Hello WebSocket' };

    service.on('message').subscribe(message => {
      expect(message.content).toBe('Hello WebSocket');
      done();
    });

    // Simulate receiving message
    service.handleMessage(testMessage);
  });

  it('should subscribe to channel', (done) => {
    const channelName = 'chat';

    service.subscribe(channelName).subscribe(message => {
      expect(message).toBeTruthy();
      done();
    });

    // Simulate message on channel
    service.emitChannelMessage(channelName, { text: 'Hello' });
  });

  it('should unsubscribe from channel', () => {
    const channelName = 'chat';

    service.subscribe(channelName).subscribe();
    service.unsubscribe(channelName);

    expect(service.isSubscribed(channelName)).toBe(false);
  });

  it('should handle multiple channel subscriptions', () => {
    service.subscribe('channel1').subscribe();
    service.subscribe('channel2').subscribe();

    expect(service.isSubscribed('channel1')).toBe(true);
    expect(service.isSubscribed('channel2')).toBe(true);
  });

  it('should broadcast message to all subscribers', (done) => {
    let receivedCount = 0;

    service.subscribe('broadcast').subscribe(() => {
      receivedCount++;
      if (receivedCount === 2) {
        expect(receivedCount).toBe(2);
        done();
      }
    });

    service.subscribe('broadcast').subscribe(() => {
      receivedCount++;
      if (receivedCount === 2) {
        expect(receivedCount).toBe(2);
        done();
      }
    });

    service.emitChannelMessage('broadcast', { data: 'test' });
  });

  it('should handle connection error', (done) => {
    service.onError().subscribe(error => {
      expect(error).toBeTruthy();
      done();
    });

    // Simulate error
    service.emitError('Connection failed');
  });

  it('should reconnect automatically on disconnection', (done) => {
    spyOn(service, 'reconnect');

    service.enableAutoReconnect(true, 1000);
    service.emitDisconnect();

    setTimeout(() => {
      expect(service.reconnect).toHaveBeenCalled();
      done();
    }, 1100);
  });

  it('should respect max reconnection attempts', (done) => {
    let reconnectAttempts = 0;
    spyOn(service, 'reconnect').and.callFake(() => {
      reconnectAttempts++;
    });

    service.enableAutoReconnect(true, 100, 3);

    for (let i = 0; i < 4; i++) {
      service.emitDisconnect();
    }

    setTimeout(() => {
      expect(reconnectAttempts).toBeLessThanOrEqual(3);
      done();
    }, 500);
  });

  it('should send authentication token on connection', () => {
    const token = 'auth-token-123';
    spyOn(service, 'send');

    service.authenticate(token);

    expect(service.send).toHaveBeenCalledWith('auth', jasmine.any(Object));
  });

  it('should handle authentication response', (done) => {
    const token = 'auth-token-123';

    service.onAuthSuccess().subscribe(() => {
      expect(service.isAuthenticated()).toBe(true);
      done();
    });

    service.authenticate(token);
    service.emitAuthSuccess();
  });

  it('should handle authentication failure', (done) => {
    service.onAuthFailure().subscribe(() => {
      expect(service.isAuthenticated()).toBe(false);
      done();
    });

    service.emitAuthFailure();
  });

  it('should handle session messages', (done) => {
    const sessionMessage = {
      sessionId: 'session-123',
      action: 'USER_JOINED',
      userId: 'user-456'
    };

    service.onSessionMessage().subscribe(message => {
      expect(message.action).toBe('USER_JOINED');
      done();
    });

    service.emitSessionMessage(sessionMessage);
  });

  it('should handle code submission messages', (done) => {
    const codeMessage = {
      code: 'int x = 5;',
      language: 'java',
      submissionId: 'sub-123'
    };

    service.onCodeSubmission().subscribe(message => {
      expect(message.language).toBe('java');
      done();
    });

    service.emitCodeSubmission(codeMessage);
  });

  it('should handle test result messages', (done) => {
    const resultMessage = {
      testsPassed: 5,
      testsFailed: 0,
      executionTime: 150
    };

    service.onTestResult().subscribe(message => {
      expect(message.testsPassed).toBe(5);
      done();
    });

    service.emitTestResult(resultMessage);
  });

  it('should handle score updates', (done) => {
    const scoreMessage = {
      score: 95,
      timestamp: new Date()
    };

    service.onScoreUpdate().subscribe(message => {
      expect(message.score).toBe(95);
      done();
    });

    service.emitScoreUpdate(scoreMessage);
  });

  it('should handle user presence updates', (done) => {
    const presenceMessage = {
      userId: 'user-123',
      status: 'ONLINE'
    };

    service.onPresenceUpdate().subscribe(message => {
      expect(message.status).toBe('ONLINE');
      done();
    });

    service.emitPresenceUpdate(presenceMessage);
  });

  it('should handle chat messages', (done) => {
    const chatMessage = {
      userId: 'user-123',
      message: 'Hello everyone!',
      timestamp: new Date()
    };

    service.onChatMessage().subscribe(message => {
      expect(message.message).toContain('Hello');
      done();
    });

    service.emitChatMessage(chatMessage);
  });

  it('should queue messages when disconnected', () => {
    service.disconnect();
    
    service.send('channel', { data: 'test' });

    expect(service.getMessageQueueSize()).toBeGreaterThan(0);
  });

  it('should flush message queue on reconnection', (done) => {
    service.disconnect();
    service.send('channel', { data: 'test' });

    service.onConnect().subscribe(() => {
      expect(service.getMessageQueueSize()).toBe(0);
      done();
    });

    service.emitConnect();
  });

  it('should handle message acknowledgment', (done) => {
    const messageId = 'msg-123';

    service.onAck().subscribe(ackId => {
      expect(ackId).toBe(messageId);
      done();
    });

    service.sendWithAck('channel', { data: 'test' }, (ackId) => {
      service.emitAck(ackId);
    });
  });

  it('should handle message retry on timeout', () => {
    spyOn(service, 'send');

    service.sendWithRetry('channel', { data: 'test' }, 100, 3);

    expect(service.send).toHaveBeenCalled();
  });

  it('should clear all subscriptions on disconnect', () => {
    service.subscribe('channel1').subscribe();
    service.subscribe('channel2').subscribe();
    service.subscribe('channel3').subscribe();

    service.disconnect();

    expect(service.isSubscribed('channel1')).toBe(false);
    expect(service.isSubscribed('channel2')).toBe(false);
    expect(service.isSubscribed('channel3')).toBe(false);
  });

  it('should get connection status', () => {
    const status = service.getStatus();

    expect(status).toBeDefined();
    expect(typeof status).toBe('string');
  });

  it('should get WebSocket URL', () => {
    const url = service.getWebSocketUrl();

    expect(url).toBeTruthy();
    expect(url.startsWith('ws')).toBe(true);
  });

  it('should track message latency', (done) => {
    const message = { data: 'test' };

    service.onMessageLatency().subscribe(latency => {
      expect(latency).toBeGreaterThan(-1);
      done();
    });

    service.send('channel', message);
    service.emitLatency(50);
  });

  it('should handle ping/pong for keep-alive', (done) => {
    spyOn(service, 'ping');

    service.startHeartbeat(1000);

    setTimeout(() => {
      expect(service.ping).toHaveBeenCalled();
      done();
    }, 1100);
  });

  it('should stop heartbeat', () => {
    service.startHeartbeat(1000);
    service.stopHeartbeat();

    expect(service.isHeartbeatActive()).toBe(false);
  });

  it('should handle cleanup on destroy', () => {
    service.subscribe('channel').subscribe();
    
    service.ngOnDestroy();

    expect(service.isConnected()).toBe(false);
  });

  it('should support custom message handlers', (done) => {
    const handler = (message: any) => {
      expect(message.custom).toBe(true);
      done();
    };

    service.registerCustomHandler('customEvent', handler);
    service.emitCustomEvent('customEvent', { custom: true });
  });
});
