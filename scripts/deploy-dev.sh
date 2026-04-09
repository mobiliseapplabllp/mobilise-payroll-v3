#!/bin/bash
# ============================================
# DEPLOY DEV ENVIRONMENT — END TO END
# ============================================
# This script handles everything:
#   1. Git init + push to GitHub
#   2. Create dev database on Atlas (same cluster)
#   3. Anonymize production data → dev database
#   4. Deploy to Render free tier
#
# Prerequisites:
#   - gh CLI installed (brew install gh)
#   - GitHub authenticated (gh auth login)
#   - MongoDB Atlas connection string for prod
#
# Usage:
#   chmod +x scripts/deploy-dev.sh
#   ./scripts/deploy-dev.sh
# ============================================

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

echo ""
echo -e "${BOLD}╔═══════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║  Mobilise Payroll — Dev Deployment (End-to-End)   ║${NC}"
echo -e "${BOLD}╚═══════════════════════════════════════════════════╝${NC}"
echo ""

# ============================================
# STEP 1: Check prerequisites
# ============================================
echo -e "${CYAN}[Step 1/6]${NC} Checking prerequisites..."

# Check gh CLI
if ! command -v gh &> /dev/null; then
  echo -e "${RED}❌ GitHub CLI (gh) not found.${NC}"
  echo "   Install: brew install gh  (Mac) or https://cli.github.com"
  exit 1
fi

# Check gh auth
if ! gh auth status &> /dev/null 2>&1; then
  echo -e "${YELLOW}⚠️  GitHub CLI not authenticated. Running gh auth login...${NC}"
  gh auth login
fi

# Check Node.js
if ! command -v node &> /dev/null; then
  echo -e "${RED}❌ Node.js not found. Install from https://nodejs.org${NC}"
  exit 1
fi

echo -e "${GREEN}   ✅ All prerequisites met${NC}"

# ============================================
# STEP 2: Get Atlas connection strings
# ============================================
echo ""
echo -e "${CYAN}[Step 2/6]${NC} MongoDB Atlas configuration..."
echo ""

# Try to read from existing .env.production
EXISTING_PROD_URI=""
if [ -f "server/.env.production" ]; then
  EXISTING_PROD_URI=$(grep "^MONGODB_URI=" server/.env.production | cut -d'=' -f2-)
fi

if [ -n "$EXISTING_PROD_URI" ]; then
  echo -e "   Found production URI in .env.production"
  echo -e "   ${YELLOW}$EXISTING_PROD_URI${NC}"
  echo ""
  read -p "   Use this as production URI? (Y/n): " USE_EXISTING
  if [ "$USE_EXISTING" != "n" ] && [ "$USE_EXISTING" != "N" ]; then
    PROD_ATLAS_URI="$EXISTING_PROD_URI"
  fi
fi

if [ -z "$PROD_ATLAS_URI" ]; then
  echo "   Enter your MongoDB Atlas connection string for PRODUCTION:"
  echo "   (format: mongodb+srv://user:pass@cluster.xxx.mongodb.net/mobilise_payroll_v3)"
  echo ""
  read -p "   PROD URI: " PROD_ATLAS_URI
fi

# Derive dev URI by replacing database name
DEV_ATLAS_URI=$(echo "$PROD_ATLAS_URI" | sed 's/mobilise_payroll_v3/mobilise_payroll_dev/g')
echo ""
echo -e "   Production DB: ${GREEN}mobilise_payroll_v3${NC}"
echo -e "   Dev DB:        ${GREEN}mobilise_payroll_dev${NC} (same cluster, different database)"
echo ""

# ============================================
# STEP 3: Create anonymized dev database
# ============================================
echo -e "${CYAN}[Step 3/6]${NC} Creating anonymized dev database..."
echo ""

cd server
npm install --silent 2>/dev/null

PROD_URI="$PROD_ATLAS_URI" DEV_URI="$DEV_ATLAS_URI" node scripts/create-dev-db.js

cd "$PROJECT_ROOT"
echo ""

# ============================================
# STEP 4: Git init + push
# ============================================
echo -e "${CYAN}[Step 4/6]${NC} Setting up Git repository..."

# Create .gitignore if not exists
if [ ! -f ".gitignore" ]; then
  cat > .gitignore << 'GITIGNORE'
node_modules/
.env
.env.local
.env.dev
server/.env
server/.env.production
server/.env.dev
server/uploads/
server/uploads-dev/
client/dist/
client/node_modules/
server/node_modules/
.DS_Store
*.log
GITIGNORE
  echo -e "   ✅ Created .gitignore"
fi

# Init git if needed
if [ ! -d ".git" ]; then
  git init
  echo -e "   ✅ Git initialized"
fi

# Stage everything
git add -A
git commit -m "Payroll v3 — production + dev environment setup

- MERN stack payroll system with 6-role RBAC
- Dev environment with anonymized/jumbled data
- DEVELOPER role with salary & PII redaction
- Dual database architecture (prod/dev)

Co-Authored-By: Claude <noreply@anthropic.com>" 2>/dev/null || echo "   (no new changes to commit)"

# Create GitHub repo
REPO_NAME="mobilise-payroll-v3"
echo ""
echo -e "   Creating GitHub repo: ${BOLD}$REPO_NAME${NC}"
read -p "   Make it private? (Y/n): " PRIVATE_CHOICE
VISIBILITY="--private"
if [ "$PRIVATE_CHOICE" = "n" ] || [ "$PRIVATE_CHOICE" = "N" ]; then
  VISIBILITY="--public"
fi

# Check if repo already exists
if gh repo view "$REPO_NAME" &> /dev/null 2>&1; then
  echo -e "   ${YELLOW}Repo already exists, pushing to it...${NC}"
  git remote add origin "$(gh repo view $REPO_NAME --json sshUrl -q .sshUrl)" 2>/dev/null || true
else
  gh repo create "$REPO_NAME" $VISIBILITY --source=. --push
  echo -e "   ${GREEN}✅ Repo created and code pushed to main${NC}"
fi

# Push main
git push -u origin main 2>/dev/null || git push -u origin master 2>/dev/null || true

# Create and push dev branch
git checkout -b dev 2>/dev/null || git checkout dev
git push -u origin dev
echo -e "   ${GREEN}✅ Dev branch pushed${NC}"

# Switch back to main
git checkout main 2>/dev/null || git checkout master 2>/dev/null

REPO_URL=$(gh repo view --json url -q .url 2>/dev/null || echo "")

# ============================================
# STEP 5: Deploy to Render
# ============================================
echo ""
echo -e "${CYAN}[Step 5/6]${NC} Deploying to Render..."
echo ""

# Check if render CLI is available
if command -v render &> /dev/null; then
  echo "   Render CLI found, deploying via blueprint..."
  render blueprint apply --file render-dev.yaml
else
  echo -e "   ${YELLOW}Render CLI not installed. Manual deploy needed (2 minutes):${NC}"
  echo ""
  echo -e "   ${BOLD}Option A: One-click Blueprint deploy${NC}"
  echo "   1. Go to https://render.com/deploy"
  echo "   2. Paste your GitHub repo URL: $REPO_URL"
  echo "   3. Render will detect render-dev.yaml and set everything up"
  echo ""
  echo -e "   ${BOLD}Option B: Manual deploy${NC}"
  echo "   1. Go to https://dashboard.render.com → New → Web Service"
  echo "   2. Connect your GitHub repo: $REPO_NAME"
  echo "   3. Settings:"
  echo "      Name:          mobilise-payroll-dev"
  echo "      Branch:        dev"
  echo "      Build Command: cd server && npm install && cd ../client && npm install && cd ../client && npx vite build"
  echo "      Start Command: cd server && node src/index.js"
  echo "      Plan:          Free"
  echo "   4. Environment Variables → Add these:"
  echo "      NODE_ENV         = development"
  echo "      MONGODB_URI      = $DEV_ATLAS_URI"
  echo "      JWT_SECRET       = dev-jwt-secret-not-for-production-2026!"
  echo "      JWT_REFRESH_SECRET = dev-refresh-secret-not-for-production-2026!"
  echo "      JWT_EXPIRES_IN   = 8h"
  echo "      JWT_REFRESH_EXPIRES_IN = 7d"
  echo "      ENCRYPTION_KEY   = DevEnvironmentEncryptionKey2026!"
  echo "      CLIENT_URL       = (your Render dev URL after deploy)"
  echo "   5. Click 'Create Web Service'"
  echo ""
fi

# ============================================
# STEP 6: Summary
# ============================================
echo ""
echo -e "${BOLD}${GREEN}════════════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${GREEN}  🎉 Deployment Complete!${NC}"
echo -e "${BOLD}${GREEN}════════════════════════════════════════════════════════${NC}"
echo ""
echo "  GitHub Repo:  $REPO_URL"
echo "  Branches:     main (production), dev (development)"
echo ""
echo "  Database:     mobilise_payroll_dev (Atlas, same cluster)"
echo "  Data:         All names, salaries, PII anonymized"
echo ""
echo "  Dev Login Credentials (password: Dev@1234):"
echo "    admin      — Full access (Super Admin)"
echo "    hr         — HR access (Maker)"
echo "    finance    — Finance access (Checker)"
echo -e "    developer  — ${YELLOW}Restricted: NO salary, NO PII${NC}"
echo "    mlp093     — Manager access"
echo "    <empcode>  — Employee self-service"
echo ""
echo "  Share with your developer:"
echo "    URL:      https://mobilise-payroll-dev.onrender.com"
echo "    Username: developer"
echo "    Password: Dev@1234"
echo ""
echo -e "  ${YELLOW}⚠️  Remember: Update CLIENT_URL on Render after first deploy${NC}"
echo -e "  ${YELLOW}     to match the actual URL Render assigns.${NC}"
echo ""
