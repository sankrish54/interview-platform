import { WebSocketService } from './websocket.service';

describe('WebSocketService', () => {
  let service: WebSocketService;
  let client: any;

  beforeEach(() => {
    service = new WebSocketService();
    client = {
      connected: true,
      publish: vi.fn(),
      subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
      deactivate: vi.fn()
    };
    (service as any).stompClient = client;
  });

  it('publishes application messages with JSON bodies when connected', () => {
    service.sendCodeUpdate('s1', 'return 1;', 'java');
    service.sendChatMessage('s1', 'hello', 'Candidate');
    service.sendPing('s1');
    service.sendEndSession('s1');
    expect(client.publish).toHaveBeenNthCalledWith(1, { destination: '/app/session/s1/code', body: JSON.stringify({ code: 'return 1;', language: 'java' }) });
    expect(client.publish).toHaveBeenNthCalledWith(2, { destination: '/app/session/s1/chat', body: JSON.stringify({ content: 'hello', senderName: 'Candidate' }) });
    expect(client.publish).toHaveBeenNthCalledWith(3, { destination: '/app/session/s1/ping', body: '{}' });
    expect(client.publish).toHaveBeenNthCalledWith(4, { destination: '/app/session/s1/end', body: '{}' });
  });

  it('does not publish while disconnected and cleans up subscriptions', () => {
    client.connected = false;
    service.sendPing('s1');
    expect(client.publish).not.toHaveBeenCalled();
    const unsubscribe = vi.fn();
    (service as any).topicSubscriptions.set('/topic', { unsubscribe });
    service.disconnect();
    expect(unsubscribe).toHaveBeenCalled();
    expect(client.deactivate).toHaveBeenCalled();
    expect(service.isConnected()).toBe(false);
  });

  it('completes its event streams on destroy', () => {
    const messagesComplete = vi.spyOn(service.messages$, 'complete');
    const chatComplete = vi.spyOn(service.chat$, 'complete');
    service.ngOnDestroy();
    expect(messagesComplete).toHaveBeenCalled();
    expect(chatComplete).toHaveBeenCalled();
  });
});