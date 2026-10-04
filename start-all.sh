#!/bin/bash
# start-all.sh — Starts all backend services + Angular frontend
# Usage: bash start-all.sh

set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/mock-interview-frontend"
JAVA="$(/usr/libexec/java_home -v 17 2>/dev/null || echo /Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home)/bin/java"
LOGS_DIR="$PROJECT_DIR/logs"
mkdir -p "$LOGS_DIR"

# ── Check JWT_SECRET ──────────────────────────────────────────────────────────
if [ -z "$JWT_SECRET" ]; then
  echo "⚠️  JWT_SECRET not set — generating a random one for this session"
  export JWT_SECRET=$(openssl rand -hex 32)
  echo "   JWT_SECRET=$JWT_SECRET"
  echo "   Add this to your shell profile to persist across restarts:"
  echo "   echo 'export JWT_SECRET=$JWT_SECRET' >> ~/.zshrc"
fi

# ── Helper ────────────────────────────────────────────────────────────────────
start_service() {
  local name="$1"
  local jar="$2"
  local port="$3"

  if lsof -i ":$port" 2>/dev/null | grep -q LISTEN; then
    echo "✅ $name already running on :$port"
    return
  fi

  echo "🚀 Starting $name on :$port ..."
  JWT_SECRET="$JWT_SECRET" \
  JAVA_HOME="$(dirname "$JAVA")/.." \
  nohup "$JAVA" -jar "$jar" \
    > "$LOGS_DIR/${name}.log" 2>&1 &

  echo "   PID $! → logs at logs/${name}.log"
}

# ── Build all services if JARs are missing ────────────────────────────────────
build_if_needed() {
  local svc="$1"
  local jar="$BACKEND_DIR/$svc/target/${svc}-0.0.1-SNAPSHOT.jar"
  if [ ! -f "$jar" ]; then
    echo "📦 Building $svc (no JAR found)..."
    JAVA_HOME="$(dirname "$JAVA")/.." \
    mvn -f "$BACKEND_DIR/$svc/pom.xml" package -DskipTests -q
  fi
}

# ── Redis (required for JWT blacklist) ───────────────────────────────────────
if ! redis-cli ping 2>/dev/null | grep -q PONG; then
  echo "🔴 Starting Redis..."
  brew services start redis 2>/dev/null || redis-server --daemonize yes
  sleep 1
else
  echo "✅ Redis already running"
fi

# ── Build & Start Backend Services ───────────────────────────────────────────
SERVICES=("api-gateway" "auth-service" "interview-service" "session-service" "scoring-service" "reporting-service")
PORTS=(8080 8081 8082 8083 8084 8085)

for i in "${!SERVICES[@]}"; do
  build_if_needed "${SERVICES[$i]}"
  start_service "${SERVICES[$i]}" \
    "$BACKEND_DIR/${SERVICES[$i]}/target/${SERVICES[$i]}-0.0.1-SNAPSHOT.jar" \
    "${PORTS[$i]}"
done

# ── Wait for core services to be healthy ─────────────────────────────────────
echo ""
echo "⏳ Waiting for services to start (up to 30 seconds)..."
for port in 8081 8082 8083; do
  for i in {1..30}; do
    if curl -s "http://localhost:$port/actuator/health" 2>/dev/null | grep -q '"UP"'; then
      echo "  ✅ :$port is UP"
      break
    fi
    sleep 1
  done
done

# ── Start Angular Frontend ────────────────────────────────────────────────────
echo ""
echo "🌐 Starting Angular dev server on :4200..."
cd "$FRONTEND_DIR"
if lsof -i :4200 2>/dev/null | grep -q LISTEN; then
  echo "✅ Angular already running on :4200"
else
  nohup npx ng serve --proxy-config proxy.conf.json \
    > "$LOGS_DIR/frontend.log" 2>&1 &
  echo "   PID $! → logs at logs/frontend.log"
fi

echo ""
echo "═══════════════════════════════════════════════════"
echo "  All services starting. Check status with:"
echo "  tail -f $LOGS_DIR/auth-service.log"
echo "  tail -f $LOGS_DIR/frontend.log"
echo ""
echo "  App: http://localhost:4200"
echo "  Login: demo@interviewai.dev / demo1234"
echo "═══════════════════════════════════════════════════"
