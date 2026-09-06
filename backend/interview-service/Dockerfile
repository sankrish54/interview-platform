# ── Build stage ───────────────────────────────────────────────
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /build

# Install Maven (not included in eclipse-temurin:alpine images)
RUN apk add --no-cache maven

# Cache Maven dependencies separately from source (better layer caching)
COPY pom.xml ./
RUN mvn dependency:go-offline -B -q 2>/dev/null || true

# Copy source and build
COPY src ./src
RUN mvn package -DskipTests -B -q

# ── Runtime stage ─────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

WORKDIR /app
COPY --from=builder /build/target/*.jar app.jar

# JVM tuning for containers
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75 -XX:+OptimizeStringConcat -Djava.security.egd=file:/dev/./urandom"

EXPOSE 8082
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
