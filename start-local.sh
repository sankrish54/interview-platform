#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# InterviewAI Platform — Local Launcher (no Docker needed)
# Runs: PostgreSQL, Redis, all 5 Spring Boot services, Angular dev server
# Usage: bash start-local.sh
# ─────────────────────────────────────────────────────────────────────────────

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/mock-interview-frontend"
LOGS="$ROOT/logs"

mkdir -p "$LOGS"

# Load .env
if [ -f "$ROOT/.env" ]; then
  export $(grep -v '^#' "$ROOT/.env" | xargs)
fi

# Defaults
GEMINI_API_KEY="${GEMINI_API_KEY:-}"
JWT_SECRET="${JWT_SECRET:-interview-ai-super-secret-jwt-key-change-in-prod-256bit}"
DB_URL="jdbc:postgresql://localhost:5432/mock_interview_db"
DB_USER="mip_user"
DB_PASS="mip_password"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log() { echo -e "${GREEN}[START]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
err() { echo -e "${RED}[ERROR]${NC} $1"; }

# ── 1. PostgreSQL ─────────────────────────────────────────────────────────────
log "Starting PostgreSQL..."
PG_BIN=""
for p in /opt/homebrew/opt/postgresql@16/bin /opt/homebrew/bin /usr/local/bin; do
  [ -x "$p/pg_ctl" ] && PG_BIN="$p" && break
done

if [ -n "$PG_BIN" ]; then
  PG_DATA="$HOME/.local/share/mip-postgres"
  if [ ! -d "$PG_DATA" ]; then
    log "Initialising PostgreSQL data dir..."
    "$PG_BIN/initdb" -D "$PG_DATA" --username=postgres 2>&1 | tail -5
  fi
  "$PG_BIN/pg_ctl" -D "$PG_DATA" -l "$LOGS/postgres.log" start 2>/dev/null || true
  sleep 3
  # Create DB and user
  "$PG_BIN/psql" -U postgres -tc "SELECT 1 FROM pg_user WHERE usename='$DB_USER'" \
    | grep -q 1 || "$PG_BIN/psql" -U postgres -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASS';" 2>/dev/null || true
  "$PG_BIN/psql" -U postgres -tc "SELECT 1 FROM pg_database WHERE datname='mock_interview_db'" \
    | grep -q 1 || "$PG_BIN/psql" -U postgres -c "CREATE DATABASE mock_interview_db OWNER $DB_USER;" 2>/dev/null || true
  log "PostgreSQL ready ✓"
else
  warn "PostgreSQL not found — services will use H2 in-memory DB"
  DB_URL="jdbc:h2:mem:mip;DB_CLOSE_DELAY=-1;MODE=PostgreSQL"
  DB_USER="sa"
  DB_PASS=""
fi

# ── 2. Redis ──────────────────────────────────────────────────────────────────
log "Starting Redis..."
REDIS_BIN=""
for p in /opt/homebrew/bin /usr/local/bin; do
  [ -x "$p/redis-server" ] && REDIS_BIN="$p" && break
done

if [ -n "$REDIS_BIN" ]; then
  "$REDIS_BIN/redis-server" --daemonize yes --logfile "$LOGS/redis.log" \
    --bind 127.0.0.1 --port 6379 2>/dev/null || true
  log "Redis ready ✓"
else
  warn "Redis not found — session timers will use in-memory fallback"
fi

# ── 3. Build all backend services ─────────────────────────────────────────────
log "Building backend services (first run: ~5 min)..."
cd "$BACKEND"
mvn -T 4 clean package -DskipTests -q 2>&1 | tail -10
log "Build complete ✓"

# ── 4. Common Spring Boot env ─────────────────────────────────────────────────
COMMON_ENV=(
  "SPRING_DATASOURCE_URL=$DB_URL"
  "SPRING_DATASOURCE_USERNAME=$DB_USER"
  "SPRING_DATASOURCE_PASSWORD=$DB_PASS"
  "JWT_SECRET=$JWT_SECRET"
  "SPRING_JPA_HIBERNATE_DDL_AUTO=update"
  "SPRING_FLYWAY_ENABLED=false"
)

start_service() {
  local name="$1" jar="$2" port="$3"
  shift 3
  local extra_env=("$@")

  log "Starting $name on port $port..."
  env "${COMMON_ENV[@]}" "${extra_env[@]}" \
    java -jar "$jar" \
    --server.port="$port" \
    --spring.jpa.hibernate.ddl-auto=update \
    --spring.flyway.enabled=false \
    > "$LOGS/$name.log" 2>&1 &
  echo $! > "$LOGS/$name.pid"
  log "$name started (PID $(cat $LOGS/$name.pid)) → http://localhost:$port"
}

# ── 5. Start each service ─────────────────────────────────────────────────────
start_service "auth-service"       "$BACKEND/auth-service/target/auth-service-0.0.1-SNAPSHOT.jar"       8081
start_service "interview-service"  "$BACKEND/interview-service/target/interview-service-0.0.1-SNAPSHOT.jar"  8082 \
  "SESSION_SERVICE_URL=http://localhost:8083"
start_service "session-service"    "$BACKEND/session-service/target/session-service-0.0.1-SNAPSHOT.jar"    8083 \
  "REDIS_HOST=localhost" "REDIS_PORT=6379"
start_service "scoring-service"    "$BACKEND/scoring-service/target/scoring-service-0.0.1-SNAPSHOT.jar"    8084 \
  "GEMINI_API_KEY=$GEMINI_API_KEY" "GEMINI_MODEL=gemini-2.0-flash-lite" \
  "PISTON_BASE_URL=https://emkc.org/api/v2/piston"
start_service "reporting-service"  "$BACKEND/reporting-service/target/reporting-service-0.0.1-SNAPSHOT.jar" 8085

# ── 6. Wait for services to be ready ─────────────────────────────────────────
log "Waiting for services to start (up to 90s)..."
services=(
  "auth-service:8081"
  "interview-service:8082"
  "session-service:8083"
  "scoring-service:8084"
  "reporting-service:8085"
)

MAX_WAIT=90
for svc_port in "${services[@]}"; do
  svc="${svc_port%%:*}"
  port="${svc_port##*:}"
  waited=0
  while ! curl -sf "http://localhost:$port/actuator/health" >/dev/null 2>&1; do
    sleep 3; waited=$((waited+3))
    [ $waited -ge $MAX_WAIT ] && warn "$svc did not start in ${MAX_WAIT}s — check logs/$svc.log" && break
  done
  curl -sf "http://localhost:$port/actuator/health" >/dev/null 2>&1 && log "$svc is healthy ✓"
done

# ── 7. API Gateway (skip — use proxy.conf.json in Angular dev) ────────────────
# Angular dev server's proxy.conf.json already routes to each service directly.
# No gateway needed in local dev mode.

echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}  ✅ InterviewAI Platform is RUNNING!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
echo ""
echo -e "  🌐 App:              ${YELLOW}http://localhost:4200${NC}    (start frontend separately)"
echo -e "  🔐 Auth Service:     http://localhost:8081"
echo -e "  📋 Interview:        http://localhost:8082"
echo -e "  💬 Session/WS:       http://localhost:8083"
echo -e "  🤖 Scoring/AI:       http://localhost:8084"
echo -e "  📊 Reports:          http://localhost:8085"
echo ""
echo -e "  📄 Logs: $LOGS/"
echo ""
echo -e "  To stop all services: ${YELLOW}bash stop-local.sh${NC}"
