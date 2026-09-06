#!/bin/bash
echo "🛑 Stopping all services..."
lsof -ti :6379 -ti :8080 -ti :8081 -ti :8082 -ti :8083 -ti :8084 -ti :8085 -ti :4200 2>/dev/null | xargs kill -9 2>/dev/null || true
echo "✅ All stopped"
