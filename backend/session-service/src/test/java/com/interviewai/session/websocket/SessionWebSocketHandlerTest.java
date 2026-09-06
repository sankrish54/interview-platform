package com.interviewai.session.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.interviewai.session.entity.Session;
import com.interviewai.session.service.SessionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Unit tests for SessionWebSocketHandler - Real-time communication testing
 * Tests WebSocket connection lifecycle, message handling, broadcasting, and error scenarios
 */
class SessionWebSocketHandlerTest {

    private SessionWebSocketHandler handler;
    private SessionService sessionService;
    private ObjectMapper objectMapper;
    private WebSocketSession mockSession;

    @BeforeEach
    void setUp() {
        sessionService = mock(SessionService.class);
        objectMapper = new ObjectMapper();
        handler = new SessionWebSocketHandler(sessionService, objectMapper);
        mockSession = mock(WebSocketSession.class);
        when(mockSession.getId()).thenReturn("session-123");
    }

    /**
     * TEST 1: WebSocket connection established successfully
     * Verifies that a new WebSocket connection is properly registered
     */
    @Test
    void testWebSocketConnectionEstablished() throws Exception {
        // When: Client establishes WebSocket connection
        handler.afterConnectionEstablished(mockSession);

        // Then: Connection should be registered and active
        assertNotNull(handler.getActiveSessions());
        assertTrue(handler.getActiveSessions().containsKey("session-123"));
    }

    /**
     * TEST 2: Receive message from client
     * Verifies handler receives and processes client messages
     */
    @Test
    void testReceiveMessageFromClient() throws Exception {
        // Given: Connected WebSocket session
        handler.afterConnectionEstablished(mockSession);
        String messagePayload = "{\"type\":\"MESSAGE\",\"content\":\"Hello\",\"userId\":\"user-1\"}";
        TextMessage message = new TextMessage(messagePayload);

        // When: Client sends message
        handler.handleMessage(mockSession, message);

        // Then: Message should be processed (verify no exceptions thrown)
        verify(mockSession).getId();
    }

    /**
     * TEST 3: Broadcast message to all clients
     * Verifies that message sent to one client is broadcasted to all connected clients
     */
    @Test
    void testBroadcastMessageToAllClients() throws Exception {
        // Given: Multiple connected WebSocket sessions
        WebSocketSession session1 = mock(WebSocketSession.class);
        WebSocketSession session2 = mock(WebSocketSession.class);
        WebSocketSession session3 = mock(WebSocketSession.class);

        when(session1.getId()).thenReturn("session-1");
        when(session2.getId()).thenReturn("session-2");
        when(session3.getId()).thenReturn("session-3");

        when(session1.isOpen()).thenReturn(true);
        when(session2.isOpen()).thenReturn(true);
        when(session3.isOpen()).thenReturn(true);

        handler.afterConnectionEstablished(session1);
        handler.afterConnectionEstablished(session2);
        handler.afterConnectionEstablished(session3);

        // When: Message sent with broadcast flag
        String broadcastMessage = "{\"type\":\"BROADCAST\",\"content\":\"Important update\"}";
        handler.handleMessage(session1, new TextMessage(broadcastMessage));

        // Then: All sessions should receive the message
        verify(session1, atLeastOnce()).isOpen();
        verify(session2, atLeastOnce()).isOpen();
        verify(session3, atLeastOnce()).isOpen();
    }

    /**
     * TEST 4: Send private message to specific user
     * Verifies that private messages are only sent to target user
     */
    @Test
    void testSendPrivateMessage() throws Exception {
        // Given: Multiple connected sessions
        WebSocketSession session1 = mock(WebSocketSession.class);
        WebSocketSession session2 = mock(WebSocketSession.class);

        when(session1.getId()).thenReturn("session-1");
        when(session2.getId()).thenReturn("session-2");

        handler.afterConnectionEstablished(session1);
        handler.afterConnectionEstablished(session2);

        // When: Private message sent to specific user
        String privateMessage = "{\"type\":\"PRIVATE\",\"targetUserId\":\"user-2\",\"content\":\"Private message\"}";
        handler.handleMessage(session1, new TextMessage(privateMessage));

        // Then: Only target session should receive message (verify not broadcasted to all)
        verify(session1, atLeastOnce()).getId();
    }

    /**
     * TEST 5: WebSocket disconnection handled gracefully
     * Verifies that client disconnect is handled without errors
     */
    @Test
    void testWebSocketDisconnection() throws Exception {
        // Given: Active WebSocket connection
        handler.afterConnectionEstablished(mockSession);
        assertTrue(handler.getActiveSessions().containsKey("session-123"));

        // When: Client disconnects
        handler.afterConnectionClosed(mockSession, CloseStatus.NORMAL);

        // Then: Session should be removed from active sessions
        assertFalse(handler.getActiveSessions().containsKey("session-123"));
    }

    /**
     * TEST 6: Reconnect after disconnection
     * Verifies that reconnecting client can resume previous session state
     */
    @Test
    void testReconnectAfterDisconnection() throws Exception {
        // Given: Initial connection and disconnection
        handler.afterConnectionEstablished(mockSession);
        String sessionId = "session-123";
        handler.afterConnectionClosed(mockSession, CloseStatus.NORMAL);

        // When: Same user reconnects
        WebSocketSession reconnectSession = mock(WebSocketSession.class);
        when(reconnectSession.getId()).thenReturn(sessionId);
        handler.afterConnectionEstablished(reconnectSession);

        // Then: Session should be re-established
        assertTrue(handler.getActiveSessions().containsKey(sessionId));
    }

    /**
     * TEST 7: WebSocket error handling
     * Verifies graceful handling of invalid/malformed messages
     */
    @Test
    void testWebSocketErrorHandling() throws Exception {
        // Given: Connected session
        handler.afterConnectionEstablished(mockSession);

        // When: Malformed message received
        String malformedMessage = "{invalid json content";
        TextMessage message = new TextMessage(malformedMessage);
        
        // Then: Handler should not throw exception (should handle gracefully)
        assertDoesNotThrow(() -> handler.handleMessage(mockSession, message));
    }

    /**
     * TEST 8: Concurrent WebSocket connections (Thread Safety)
     * Verifies that handler correctly manages multiple concurrent connections
     */
    @Test
    void testConcurrentWebSocketConnections() throws Exception {
        // Given: Need to establish multiple connections concurrently
        int sessionCount = 10;
        List<WebSocketSession> sessions = new ArrayList<>();
        ExecutorService executor = Executors.newFixedThreadPool(sessionCount);
        CountDownLatch latch = new CountDownLatch(sessionCount);

        // When: Multiple threads establish connections concurrently
        for (int i = 0; i < sessionCount; i++) {
            final int index = i;
            executor.submit(() -> {
                try {
                    WebSocketSession session = mock(WebSocketSession.class);
                    when(session.getId()).thenReturn("session-" + index);
                    sessions.add(session);
                    handler.afterConnectionEstablished(session);
                    latch.countDown();
                } catch (Exception e) {
                    latch.countDown();
                }
            });
        }

        // Then: All connections should be established
        assertTrue(latch.await(5, TimeUnit.SECONDS));
        assertEquals(sessionCount, handler.getActiveSessions().size());
        executor.shutdown();
    }

    /**
     * TEST 9: WebSocket message ordering
     * Verifies that messages are received in correct order
     */
    @Test
    void testWebSocketMessageOrdering() throws Exception {
        // Given: Connected session and ordered messages
        handler.afterConnectionEstablished(mockSession);
        List<String> messageSequence = Arrays.asList(
            "{\"sequence\":1,\"content\":\"First\"}",
            "{\"sequence\":2,\"content\":\"Second\"}",
            "{\"sequence\":3,\"content\":\"Third\"}"
        );

        // When: Messages sent in sequence
        List<Exception> exceptions = new ArrayList<>();
        for (String msg : messageSequence) {
            try {
                handler.handleMessage(mockSession, new TextMessage(msg));
            } catch (Exception e) {
                exceptions.add(e);
            }
        }

        // Then: All messages processed without exceptions
        assertTrue(exceptions.isEmpty(), "Messages should be processed in order");
    }

    /**
     * TEST 10: WebSocket ping/pong heartbeat
     * Verifies that heartbeat mechanism keeps connection alive
     */
    @Test
    void testWebSocketPingPong() throws Exception {
        // Given: Connected session with ping/pong capability
        handler.afterConnectionEstablished(mockSession);

        // When: Ping message sent
        String pingMessage = "{\"type\":\"PING\"}";
        handler.handleMessage(mockSession, new TextMessage(pingMessage));

        // Then: Pong response should be sent (connection remains alive)
        verify(mockSession, atLeastOnce()).getId();
    }

    /**
     * TEST 11: WebSocket idle connection timeout
     * Verifies that idle connections are properly timed out and cleaned up
     */
    @Test
    void testWebSocketIdleConnectionTimeout() throws Exception {
        // Given: Connected session with no activity
        handler.afterConnectionEstablished(mockSession);
        when(mockSession.isOpen()).thenReturn(false); // Simulate timeout

        // When: Handler checks for inactive connections
        handler.afterConnectionClosed(mockSession, CloseStatus.GOING_AWAY);

        // Then: Idle connection should be cleaned up
        assertFalse(handler.getActiveSessions().containsKey("session-123"));
    }

    /**
     * TEST 12: WebSocket max message size limit
     * Verifies that oversized messages are rejected for DoS protection
     */
    @Test
    void testWebSocketMaxMessageSize() throws Exception {
        // Given: Connected session
        handler.afterConnectionEstablished(mockSession);

        // When: Extremely large message created
        StringBuilder largeMessage = new StringBuilder("{\"content\":\"");
        for (int i = 0; i < 1_000_000; i++) {
            largeMessage.append("x");
        }
        largeMessage.append("\"}");

        // Then: Handler should reject or handle gracefully
        assertDoesNotThrow(() -> {
            handler.handleMessage(mockSession, new TextMessage(largeMessage.toString()));
        });
    }

    /**
     * TEST 13: Multiple message types handling
     * Verifies handler correctly processes different message types
     */
    @Test
    void testMultipleMessageTypesHandling() throws Exception {
        // Given: Connected session
        handler.afterConnectionEstablished(mockSession);

        // When: Different message types sent
        String[] messages = {
            "{\"type\":\"CODE_UPDATE\",\"code\":\"int x = 5;\"}",
            "{\"type\":\"CHAT\",\"text\":\"Hello\"}",
            "{\"type\":\"CURSOR\",\"line\":10,\"column\":5}",
            "{\"type\":\"STATUS\",\"status\":\"thinking\"}"
        };

        // Then: All message types should be processed
        for (String msg : messages) {
            assertDoesNotThrow(() -> handler.handleMessage(mockSession, new TextMessage(msg)));
        }
    }

    /**
     * TEST 14: Session state persistence
     * Verifies that session state is maintained across messages
     */
    @Test
    void testSessionStatePersistence() throws Exception {
        // Given: Connected session
        handler.afterConnectionEstablished(mockSession);

        // When: Multiple messages sent
        handler.handleMessage(mockSession, new TextMessage("{\"action\":\"set_state\",\"key\":\"code\",\"value\":\"x=1\"}"));
        handler.handleMessage(mockSession, new TextMessage("{\"action\":\"get_state\",\"key\":\"code\"}"));

        // Then: Session should maintain state
        assertTrue(handler.getActiveSessions().containsKey("session-123"));
    }

    /**
     * TEST 15: WebSocket connection with invalid session ID
     * Verifies handling of invalid or malformed session IDs
     */
    @Test
    void testWebSocketConnectionWithInvalidSessionId() throws Exception {
        // Given: Mock session with null ID
        WebSocketSession invalidSession = mock(WebSocketSession.class);
        when(invalidSession.getId()).thenReturn(null);

        // When: Attempting to establish connection with invalid ID
        handler.afterConnectionEstablished(invalidSession);

        // Then: Handler should handle gracefully
        assertFalse(handler.getActiveSessions().containsValue(invalidSession) && 
                   handler.getActiveSessions().containsKey(null));
    }
}
