#!/bin/bash
# ============================================================
# restart-all.sh — restarts all Mock Interview Platform services
# Usage: chmod +x restart-all.sh && ./restart-all.sh
# ============================================================
set -e

PLATFORM_DIR="$(cd "$(dirname "$0")" && pwd)"
JAVA_HOME="/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home"
export JAVA_HOME PATH="$JAVA_HOME/bin:$PATH"

# Load secrets from .env
if [ -f "$PLATFORM_DIR/.env" ]; then
  export $(grep -v '^#' "$PLATFORM_DIR/.env" | xargs)
fi

export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:5432/mock_interview_db"
export SPRING_DATASOURCE_USERNAME="mip_user"
export SPRING_DATASOURCE_PASSWORD="mip_dev_password_2024"
export REDIS_HOST="localhost"
export REDIS_PORT="6379"
export JUDGE0_BASE_URL="http://localhost:2358"
export OPENAI_API_KEY="${OPENAI_API_KEY:-}"

echo "======================================"
echo " Mock Interview Platform — Full Start"
echo "======================================"

# ── 1. Docker infrastructure ──────────────────────────────
echo ""
echo "▶ Starting PostgreSQL + Redis..."
cd "$PLATFORM_DIR"
docker compose up -d postgres redis 2>/dev/null || \
  docker-compose up -d postgres redis 2>/dev/null || \
  echo "⚠️  Docker compose failed — make sure Docker Desktop is running"

sleep 5
docker compose ps 2>/dev/null | grep -E "postgres|redis" || true

# ── 2. Kill any stale backend processes ──────────────────
echo ""
echo "▶ Stopping any old backend processes..."
for port in 8081 8082 8083 8084 8085; do
  lsof -ti :$port | xargs kill -9 2>/dev/null && echo "  Killed process on :$port" || true
done
sleep 2

# ── 3. Start all microservices ───────────────────────────
echo ""
echo "▶ Starting microservices..."

start_service() {
  local name=$1
  local dir=$2
  local log=$3
  echo "  Starting $name..."
  cd "$PLATFORM_DIR/$dir"
  nohup mvn spring-boot:run > "$log" 2>&1 &
  echo "  $name PID $! → $log"
}

start_service "auth-service"      "backend/auth-service"      "/tmp/auth.log"
start_service "interview-service" "backend/interview-service"  "/tmp/interview.log"
start_service "session-service"   "backend/session-service"   "/tmp/session.log"
start_service "scoring-service"   "backend/scoring-service"   "/tmp/scoring.log"
start_service "reporting-service" "backend/reporting-service" "/tmp/reporting.log"

# ── 4. Start Angular frontend ────────────────────────────
echo ""
echo "▶ Starting Angular frontend..."
lsof -ti :4200 | xargs kill -9 2>/dev/null || true
sleep 1
cd "$PLATFORM_DIR/mock-interview-frontend"
nohup npm run start > /tmp/frontend.log 2>&1 &
echo "  Frontend PID $! → /tmp/frontend.log"

# ── 5. Wait and report ───────────────────────────────────
echo ""
echo "▶ Waiting 40s for services to start..."
sleep 40

echo ""
echo "======================================"
echo " Service Status"
echo "======================================"
for port in 4200 8081 8082 8083 8084 8085; do
  label="Unknown"
  case $port in
    4200) label="Angular Frontend";;
    8081) label="auth-service";;
    8082) label="interview-service";;
    8083) label="session-service";;
    8084) label="scoring-service";;
    8085) label="reporting-service";;
  esac
  if lsof -i :$port 2>/dev/null | grep -q LISTEN; then
    echo "  ✅ :$port $label"
  else
    echo "  ❌ :$port $label — check log"
  fi
done

echo ""
echo "Open: http://localhost:4200"
echo "Credentials:"
echo "  demo@interviewai.dev / demo1234"
echo "  admin@interviewai.dev / Admin@123"
echo "======================================"
