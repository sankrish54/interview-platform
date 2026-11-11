#!/usr/bin/env bash
# ============================================================
#  InterviewAI — Platform Launch Script
#  Usage: bash launch-services.sh
#  All services use 100% free software — swap to paid via env vars
# ============================================================
set -e

JAVA="/Users/santhoshkrishnareddygudimetla/Library/Java/JavaVirtualMachines/ms-21.0.11/Contents/Home/bin/java"
BASE="$(cd "$(dirname "$0")" && pwd)"
LOGS="$BASE/logs"
mkdir -p "$LOGS"

# ── Configurable via environment variables (swap free → paid here) ──
if [ -f "$BASE/.env" ]; then
  echo "▶ Loading environment from $BASE/.env..."
  set -a
  source "$BASE/.env"
  set +a
fi

DB_URL="${SPRING_DATASOURCE_URL:-jdbc:postgresql://localhost:5432/mock_interview_db}"
DB_USER="${SPRING_DATASOURCE_USERNAME:-mip_user}"
DB_PASS="${SPRING_DATASOURCE_PASSWORD:-mip_password}"
JWT_SECRET="${JWT_SECRET:-interview-ai-super-secret-jwt-key-change-in-prod-256bit}"
export GEMINI_API_KEY="${GEMINI_API_KEY:-}"
GEMINI_MODEL="${GEMINI_MODEL:-gemini-2.5-flash}"
REDIS_HOST="${REDIS_HOST:-localhost}"
REDIS_PORT="${REDIS_PORT:-6379}"

# ── Step 1: Start Redis (free, self-hosted) ──────────────────
echo "▶ Starting Redis..."
if ! redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping &>/dev/null; then
  /opt/homebrew/opt/redis/bin/redis-server \
    --port "$REDIS_PORT" --daemonize yes \
    --logfile "$LOGS/redis.log" 2>/dev/null || true
  sleep 2
fi
redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping &>/dev/null \
  && echo "  ✅ Redis UP" || echo "  ⚠️  Redis not responding — session timers may not work"

# ── Step 2: Kill any leftover services ───────────────────────
echo "▶ Cleaning up old processes..."
pkill -9 -f "interviewai" 2>/dev/null || true
for port in 8080 8081 8082 8083 8084 8085; do
  lsof -ti ":$port" 2>/dev/null | xargs kill -9 2>/dev/null || true
done
sleep 2

# ── Helper to start a service ─────────────────────────────────
start_service() {
  local name="$1" jar="$2" port="$3"
  shift 3
  echo "▶ Starting $name on :$port..."
  "$JAVA" \
    -jar "$jar" \
    --spring.datasource.url="$DB_URL" \
    --spring.datasource.username="$DB_USER" \
    --spring.datasource.password="$DB_PASS" \
    --spring.jpa.hibernate.ddl-auto=update \
    --spring.flyway.enabled=false \
    --jwt.secret="$JWT_SECRET" \
    --server.port="$port" \
    "$@" \
    > "$LOGS/${name}.log" 2>&1 &
  echo "  PID=$! → logs: $LOGS/${name}.log"
}

# ── Step 3: Start all 6 services ─────────────────────────────
start_service "auth"        "$BASE/backend/auth-service/target/auth-service-0.0.1-SNAPSHOT.jar"           8081
start_service "interview"   "$BASE/backend/interview-service/target/interview-service-0.0.1-SNAPSHOT.jar" 8082
start_service "session"     "$BASE/backend/session-service/target/session-service-0.0.1-SNAPSHOT.jar"     8083 \
  --spring.data.redis.host="$REDIS_HOST" \
  --spring.data.redis.port="$REDIS_PORT"
start_service "scoring"     "$BASE/backend/scoring-service/target/scoring-service-0.0.1-SNAPSHOT.jar"     8084 \
  --gemini.model="$GEMINI_MODEL" \
  --gemini.api-key="$GEMINI_API_KEY"
start_service "reporting"   "$BASE/backend/reporting-service/target/reporting-service-0.0.1-SNAPSHOT.jar" 8085

# Gateway does not need DB connection
echo "▶ Starting gateway on :8080..."
"$JAVA" \
  -jar "$BASE/backend/api-gateway/target/api-gateway-0.0.1-SNAPSHOT.jar" \
  --jwt.secret="$JWT_SECRET" \
  --server.port=8080 \
  > "$LOGS/gateway.log" 2>&1 &
echo "  PID=$! → logs: $LOGS/gateway.log"

# ── Step 4: Wait and health-check ────────────────────────────
echo ""
echo "⏳ Waiting 35 seconds for services to boot..."
sleep 35

echo ""
echo "─── Health Check ────────────────────────────────────────"
ALL_OK=true
for entry in "8080:gateway" "8081:auth" "8082:interview" "8083:session" "8084:scoring" "8085:reporting"; do
  port="${entry%%:*}"; name="${entry##*:}"
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 "http://localhost:$port/" 2>/dev/null)
  # Auth returns 403 on /, others return 401 — both mean "service is running"
  if [[ "$code" == "401" || "$code" == "200" || "$code" == "403" ]]; then
    printf "  ✅ :%s %-12s HTTP %s\n" "$port" "$name" "$code"
  else
    printf "  ❌ :%s %-12s HTTP %s — check %s/%s.log\n" "$port" "$name" "$code" "$LOGS" "$name"
    ALL_OK=false
  fi
done

FE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:4200/ 2>/dev/null)
[[ "$FE" == "200" ]] \
  && echo "  ✅ :4200 Frontend    HTTP $FE" \
  || echo "  ⚠️  :4200 Frontend    HTTP $FE — run: npm start in mock-interview-frontend/"

echo ""
if $ALL_OK; then
  echo "╔══════════════════════════════════════════════════════╗"
  echo "║  🚀 ALL SERVICES RUNNING — InterviewAI is ready!    ║"
  echo "║                                                      ║"
  echo "║  Frontend → http://localhost:4200                    ║"
  echo "║  Login    → demo@interviewai.dev / demo1234          ║"
  echo "║                                                      ║"
  echo "║  Free Stack: Gemini AI + Jitsi Video + Local Runner  ║"
  echo "╚══════════════════════════════════════════════════════╝"
else
  echo "⚠️  Some services failed. Check logs in: $LOGS/"
fi
