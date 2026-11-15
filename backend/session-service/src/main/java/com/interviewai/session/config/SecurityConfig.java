package com.interviewai.session.config;

import com.interviewai.session.security.JwtTokenProvider;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);
    private final JwtTokenProvider jwt;
    private final org.springframework.data.redis.core.StringRedisTemplate redisTemplate;

    // Explicit constructor — avoid @RequiredArgsConstructor with anonymous inner classes
    public SecurityConfig(JwtTokenProvider jwt, org.springframework.data.redis.core.StringRedisTemplate redisTemplate) {
        this.jwt = jwt;
        this.redisTemplate = redisTemplate;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(headers -> headers
                .frameOptions(fo -> fo.deny())
                .contentTypeOptions(cto -> {})
                .httpStrictTransportSecurity(hsts -> hsts
                    .maxAgeInSeconds(31536000)
                    .includeSubDomains(true))
                .xssProtection(xss -> {})
                .addHeaderWriter(new StaticHeadersWriter("X-Content-Type-Options", "nosniff"))
                .addHeaderWriter(new StaticHeadersWriter("Referrer-Policy", "strict-origin-when-cross-origin"))
            )
            .authorizeHttpRequests(auth -> auth
                // Health check and WebSocket handshake endpoints are always public
                .requestMatchers("/actuator/health", "/ws/**", "/ws/info").permitAll()
                // All other actuator endpoints require ADMIN role
                .requestMatchers("/actuator/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex.authenticationEntryPoint((req, res, authEx) -> { try { res.setStatus(401); res.setContentType("application/json"); res.getWriter().write("{\"error\":\"Unauthorized\",\"status\":401}"); } catch(Exception ignored) {} }))
            .addFilterBefore(jwtFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public OncePerRequestFilter jwtFilter() {
        JwtTokenProvider jwtRef = this.jwt; // capture reference for use in filter
        org.springframework.data.redis.core.StringRedisTemplate redisRef = this.redisTemplate;
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(
                HttpServletRequest req, HttpServletResponse res, FilterChain chain
            ) throws ServletException, IOException {
                String header = req.getHeader("Authorization");
                if (StringUtils.hasText(header) && header.startsWith("Bearer ")) {
                    String token = header.substring(7);
                    try {
                        if (jwtRef.validateToken(token)) {
                            String jti = jwtRef.parseClaims(token).getId();
                            if (jti != null && Boolean.TRUE.equals(redisRef.hasKey("jwt:blacklist:" + jti))) {
                                log.warn("REST request rejected — revoked JWT (jti={})", jti);
                                res.setStatus(401);
                                res.setContentType("application/json");
                                res.getWriter().write("{\"error\":\"Token has been revoked — please log in again\",\"status\":401}");
                                return;
                            }
                            String userId = jwtRef.getUserId(token).toString();
                            String role   = jwtRef.parseClaims(token).get("role", String.class);
                            if (role == null) role = "CANDIDATE";
                            var auth = new UsernamePasswordAuthenticationToken(
                                userId, null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role))
                            );
                            SecurityContextHolder.getContext().setAuthentication(auth);
                        }
                    } catch (Exception e) {
                        log.warn("JWT validation failed for request [{}]: {}", req.getRequestURI(), e.getMessage());
                    }
                }
                chain.doFilter(req, res);
            }
        };
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of(
            "http://localhost:*",
            "http://127.0.0.1:*",
            "https://*.interviewai.dev"
        ));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Requested-With", "Accept"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
