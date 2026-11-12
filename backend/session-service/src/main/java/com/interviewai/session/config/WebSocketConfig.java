package com.interviewai.session.config;

import com.interviewai.session.websocket.JwtHandshakeInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtHandshakeInterceptor jwtHandshakeInterceptor;  // H-4: auth on upgrade

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Use Redis relay in production; simple broker for dev
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
            .setAllowedOriginPatterns("http://localhost:*", "http://127.0.0.1:*", "https://*.interviewai.dev")
            .addInterceptors(jwtHandshakeInterceptor)   // H-4: reject unauthenticated upgrades
            .setHandshakeHandler(new org.springframework.web.socket.server.support.DefaultHandshakeHandler() {
                @Override
                protected java.security.Principal determineUser(
                    org.springframework.http.server.ServerHttpRequest request,
                    org.springframework.web.socket.WebSocketHandler wsHandler,
                    java.util.Map<String, Object> attributes
                ) {
                    String userId = (String) attributes.get("userId");
                    return userId != null ? () -> userId : null;
                }
            })
            .withSockJS();
    }
}

