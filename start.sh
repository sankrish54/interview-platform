#!/bin/bash
set -e

echo "🛑 Stopping any existing services..."
lsof -ti :6379 -ti :8080 -ti :8081 -ti :8082 -ti :8083 -ti :8084 -ti :8085 -ti :4200 2>/dev/null | xargs kill -9 2>/dev/null || true
sleep 2

export JAVA_HOME="/Users/santhoshkrishnareddygudimetla/Library/Java/JavaVirtualMachines/ms-21.0.11/Contents/Home"
BASE="/Users/santhoshkrishnareddygudimetla/.gemini/antigravity/scratch/mock-interview-platform/backend"
FRONTEND="/Users/santhoshkrishnareddygudimetla/.gemini/antigravity/scratch/mock-interview-platform/mock-interview-frontend"

echo "🔴 Starting Redis..."
nohup redis-server > /tmp/redis.log 2>&1 &
sleep 2
redis-cli ping && echo "✅ Redis up" || echo "❌ Redis failed"

echo "🔵 Starting Auth Service (8081)..."
nohup "$JAVA_HOME/bin/java" -jar "$BASE/auth-service/target/auth-service-0.0.1-SNAPSHOT.jar" \
  --spring.datasource.url=jdbc:postgresql://localhost:5432/mock_interview_db \
  --spring.datasource.username=mip_user \
  --spring.datasource.password=mip_password \
  --spring.jpa.hibernate.ddl-auto=update \
  --spring.flyway.enabled=false \
  --jwt.secret=interview-ai-super-secret-jwt-key-change-in-prod-256bit \
  --server.port=8081 > /tmp/auth.log 2>&1 &

echo "🟣 Starting Interview Service (8082)..."
nohup "$JAVA_HOME/bin/java" -jar "$BASE/interview-service/target/interview-service-0.0.1-SNAPSHOT.jar" \
  --spring.datasource.url=jdbc:postgresql://localhost:5432/mock_interview_db \
  --spring.datasource.username=mip_user \
  --spring.datasource.password=mip_password \
  --spring.jpa.hibernate.ddl-auto=update \
  --spring.flyway.enabled=false \
  --jwt.secret=interview-ai-super-secret-jwt-key-change-in-prod-256bit \
  --server.port=8082 > /tmp/interview.log 2>&1 &

echo "🟡 Starting Session Service (8083)..."
nohup "$JAVA_HOME/bin/java" -jar "$BASE/session-service/target/session-service-0.0.1-SNAPSHOT.jar" \
  --spring.datasource.url=jdbc:postgresql://localhost:5432/mock_interview_db \
  --spring.datasource.username=mip_user \
  --spring.datasource.password=mip_password \
  --spring.jpa.hibernate.ddl-auto=update \
  --spring.flyway.enabled=false \
  --jwt.secret=interview-ai-super-secret-jwt-key-change-in-prod-256bit \
  --server.port=8083 > /tmp/session.log 2>&1 &

echo "🟠 Starting Scoring Service (8084)..."
nohup "$JAVA_HOME/bin/java" -jar "$BASE/scoring-service/target/scoring-service-0.0.1-SNAPSHOT.jar" \
  --spring.datasource.url=jdbc:postgresql://localhost:5432/mock_interview_db \
  --spring.datasource.username=mip_user \
  --spring.datasource.password=mip_password \
  --spring.jpa.hibernate.ddl-auto=update \
  --spring.flyway.enabled=false \
  --jwt.secret=interview-ai-super-secret-jwt-key-change-in-prod-256bit \
  --gemini.api-key=AIzaSyDcfRCkvfqr7ELKwvBq-j86IJRtfn0IH_M \
  --gemini.model=gemini-2.5-flash \
  --server.port=8084 > /tmp/scoring.log 2>&1 &

echo "📊 Starting Reporting Service (8085)..."
nohup "$JAVA_HOME/bin/java" -jar "$BASE/reporting-service/target/reporting-service-0.0.1-SNAPSHOT.jar" \
  --spring.datasource.url=jdbc:postgresql://localhost:5432/mock_interview_db \
  --spring.datasource.username=mip_user \
  --spring.datasource.password=mip_password \
  --spring.jpa.hibernate.ddl-auto=update \
  --spring.flyway.enabled=false \
  --jwt.secret=interview-ai-super-secret-jwt-key-change-in-prod-256bit \
  --server.port=8085 > /tmp/reporting.log 2>&1 &

echo "🌐 Starting API Gateway (8080)..."
nohup "$JAVA_HOME/bin/java" -jar "$BASE/api-gateway/target/api-gateway-0.0.1-SNAPSHOT.jar" \
  --server.port=8080 > /tmp/gateway.log 2>&1 &

echo ""
echo "⏳ Waiting 25s for all backends to start..."
sleep 25

echo ""
echo "=== Service Status ==="
for port in 6379 8080 8081 8082 8083 8084 8085; do
  result=$(lsof -i :$port 2>/dev/null | grep LISTEN | head -1)
  if [ -n "$result" ]; then echo "✅ Port $port UP"
  else echo "❌ Port $port DOWN — check /tmp/*.log"; fi
done

echo ""
echo "🚀 Starting Frontend..."
cd "$FRONTEND"
npx ng serve --open
