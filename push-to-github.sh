#!/bin/bash
# ============================================================
# push-to-github.sh
# Run this from your terminal (NOT inside the sandbox)
# Usage:
#   chmod +x push-to-github.sh
#   ./push-to-github.sh https://github.com/YOUR_USERNAME/mock-interview-platform.git
# ============================================================

REPO_URL="${1:-}"
PLATFORM_DIR="$(cd "$(dirname "$0")" && pwd)"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

echo ""
echo -e "${BOLD}${CYAN}╔════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${CYAN}║   Mock Interview Platform — Git Push   ║${NC}"
echo -e "${BOLD}${CYAN}╚════════════════════════════════════════╝${NC}"
echo ""

cd "$PLATFORM_DIR"

# ── 1. Check git config ──────────────────────────────────────
if ! git config user.name >/dev/null 2>&1; then
  echo -e "${YELLOW}Setting default git identity...${NC}"
  git config --global user.name "Mock Interview Platform"
  git config --global user.email "dev@interviewai.dev"
fi

# ── 2. Init repo if needed ───────────────────────────────────
if [ ! -d ".git" ]; then
  echo -e "${YELLOW}▶ Initializing git repository...${NC}"
  git init
  git checkout -b main
  echo -e "${GREEN}✓ Git repo initialized${NC}"
else
  echo -e "${GREEN}✓ Git repo already exists${NC}"
  # Make sure we're on main
  git checkout main 2>/dev/null || git checkout -b main 2>/dev/null
fi

# ── 3. Remove target/ dirs from tracking (safety) ───────────
echo ""
echo -e "${YELLOW}▶ Cleaning build artifacts from tracking...${NC}"
find . -name "target" -type d -not -path "*/.git/*" | while read d; do
  git rm -r --cached "$d" 2>/dev/null || true
done
find . -name "node_modules" -type d -not -path "*/.git/*" | while read d; do
  git rm -r --cached "$d" 2>/dev/null || true
done
find . -name ".angular" -type d -not -path "*/.git/*" | while read d; do
  git rm -r --cached "$d" 2>/dev/null || true
done
echo -e "${GREEN}✓ Build artifacts excluded${NC}"

# ── 4. Stage everything ──────────────────────────────────────
echo ""
echo -e "${YELLOW}▶ Staging all files...${NC}"
git add -A
echo -e "${GREEN}✓ Files staged${NC}"

# ── 5. Show what will be committed ──────────────────────────
echo ""
echo -e "${YELLOW}▶ Files to be committed:${NC}"
git diff --cached --stat

# ── 6. Commit ───────────────────────────────────────────────
echo ""
COMMIT_MSG="feat: complete mock interview platform

- Angular 17 frontend with Monaco editor, signal-based state
- 81 randomized questions (14 easy + 12 medium + 6 hard coding,
  15 Java + 10 Spring + 8 system-design + 8 DSA + 8 behavioral theory)
- Fisher-Yates shuffle for unique sessions every time
- Run/Submit code execution via Piston API
- Theory answer panel with word counter
- Sequential Q flow with next-question preview
- JWT auth (auth-service) + 5 Spring Boot microservices
- PostgreSQL + Redis via Docker Compose
- Flyway migrations (V1 schema, V2 questions, V3 demo users)
- one-command start.sh startup script"

git commit -m "$COMMIT_MSG"
echo -e "${GREEN}✓ Committed${NC}"

# ── 7. Set remote & push ─────────────────────────────────────
if [ -z "$REPO_URL" ]; then
  echo ""
  echo -e "${YELLOW}⚠ No GitHub URL provided.${NC}"
  echo ""
  echo "  Steps to push:"
  echo "  1. Create a new repo on https://github.com/new (name: mock-interview-platform)"
  echo "  2. Run:"
  echo -e "     ${CYAN}git remote add origin https://github.com/YOUR_USERNAME/mock-interview-platform.git${NC}"
  echo -e "     ${CYAN}git push -u origin main${NC}"
  echo ""
else
  echo ""
  echo -e "${YELLOW}▶ Setting remote and pushing to GitHub...${NC}"
  echo -e "${YELLOW}⚠ NOTE: Never embed tokens in URLs. Configure credentials via:${NC}"
  echo -e "   ${CYAN}gh auth login${NC}              (GitHub CLI — recommended)"
  echo -e "   ${CYAN}git credential-osxkeychain${NC} (macOS keychain)"
  echo -e "   ${CYAN}git config credential.helper store${NC} (Linux — prompts once)"
  echo ""
  git remote remove origin 2>/dev/null || true
  # Use HTTPS URL without embedded token — Git credential helper will authenticate
  CLEAN_URL=$(echo "$REPO_URL" | perl -pe 's|https://[^@]+@|https://|g')
  git remote add origin "$CLEAN_URL"
  git push -u origin main
  echo ""
  echo -e "${GREEN}${BOLD}✅ Successfully pushed to GitHub!${NC}"
  echo -e "   ${CYAN}${CLEAN_URL}${NC}"
fi

echo ""
echo -e "${BOLD}Done! 🚀${NC}"
echo ""
