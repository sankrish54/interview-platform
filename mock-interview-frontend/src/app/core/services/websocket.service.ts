import { Injectable, OnDestroy, isDevMode, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Client, IFrame, IMessage } from '@stomp/stompjs';
import { SessionEvent, ChatMessage } from '../models';

// SockJS doesn't ship with proper ESM types — declare inline
declare class SockJS {
  constructor(url: string, _reserved?: any, options?: object);
  close(): void;
}

/**
 * WebSocket service using STOMP over SockJS — matches the session-service backend.
 * Uses npm packages (@stomp/stompjs v7 Client API, sockjs-client) instead of CDN globals.
 */
@Injectable({ providedIn: 'root' })
export class WebSocketService implements OnDestroy {

  private stompClient: Client | null = null;
  private topicSubscriptions: Map<string, any> = new Map();

  isConnected = signal(false);
  messages$ = new Subject<SessionEvent>();
  chat$ = new Subject<ChatMessage>();

  connect(sessionId: string, token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.stompClient = new Client({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        webSocketFactory: () => new (window as any).SockJS('/ws'),
        connectHeaders: { Authorization: `Bearer ${token}` },
        debug: isDevMode()
          ? (msg: string) => { if (!msg.startsWith('PING') && !msg.startsWith('PONG')) console.debug('[STOMP]', msg); }
          : () => {},
        onConnect: () => {
          this.isConnected.set(true);

          this.subscribe(`/topic/session/${sessionId}/code`, (msg: IMessage) => {
            try {
              const data = JSON.parse(msg.body);
              this.messages$.next({ type: 'CODE_UPDATE', sessionId, payload: data, timestamp: Date.now() });
            } catch (e) { console.warn('[WS] Code parse error', e); }
          });

          this.subscribe(`/topic/session/${sessionId}/chat`, (msg: IMessage) => {
            try { this.chat$.next(JSON.parse(msg.body)); }
            catch (e) { console.warn('[WS] Chat parse error', e); }
          });

          this.subscribe(`/topic/session/${sessionId}/events`, (msg: IMessage) => {
            try {
              const data = JSON.parse(msg.body);
              const type = data.type === 'SESSION_ENDED' ? 'SESSION_END' : 'TIMER_SYNC';
              this.messages$.next({ type, sessionId, payload: data, timestamp: Date.now() });
            } catch (e) { console.warn('[WS] Event parse error', e); }
          });

          resolve();
        },
        onStompError: (frame: IFrame) => {
          this.isConnected.set(false);
          console.error('[WS] STOMP error:', frame);
          reject(new Error(frame.headers['message'] || 'STOMP connection failed'));
        }
      });

      this.stompClient.activate();
    });
  }

  sendCodeUpdate(sessionId: string, code: string, language: string): void {
    this.sendToApp(`/session/${sessionId}/code`, { code, language });
  }

  sendChatMessage(sessionId: string, content: string, senderName: string): void {
    this.sendToApp(`/session/${sessionId}/chat`, { content, senderName });
  }

  sendPing(sessionId: string): void {
    this.sendToApp(`/session/${sessionId}/ping`, {});
  }

  sendEndSession(sessionId: string): void {
    this.sendToApp(`/session/${sessionId}/end`, {});
  }

  private sendToApp(destination: string, body: object): void {
    if (this.stompClient?.connected) {
      this.stompClient.publish({ destination: `/app${destination}`, body: JSON.stringify(body) });
    } else {
      console.warn('[WS] Tried to send while disconnected:', destination);
    }
  }

  private subscribe(destination: string, callback: (msg: IMessage) => void): void {
    if (this.stompClient?.connected) {
      const sub = this.stompClient.subscribe(destination, callback);
      this.topicSubscriptions.set(destination, sub);
    }
  }

  disconnect(): void {
    this.topicSubscriptions.forEach(sub => {
      try { sub.unsubscribe(); } catch { /* ignore */ }
    });
    this.topicSubscriptions.clear();
    try { this.stompClient?.deactivate(); } catch { /* ignore */ }
    this.isConnected.set(false);
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.messages$.complete();
    this.chat$.complete();
  }
}
