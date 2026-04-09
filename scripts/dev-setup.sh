#!/bin/bash
# ============================================
# DEV ENVIRONMENT SETUP
# ============================================
# One-click script to set up the development
# environment with anonymized data.
#
# Usage:
#   chmod +x scripts/dev-setup.sh
#   ./scripts/dev-setup.sh
#
# Prerequisites:
#   - Node.js 18+
#   - MongoDB running locally (or Docker)
#   - Production database (mobilise_payroll_v3) populated
# ============================================

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color
BOLD='\033[1m'

echo ""
echo -e "${BOLD}╔══════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║  Mobilise Payroll — Dev Environment Setup    ║${NC}"
echo -e "${BOLD}╚══════════════════════════════════════════════╝${NC}"
echo ""

# Check if MongoDB is accessible
echo -e "${YELLOW}[1/5]${NC} Checking MongoDB connection..."
if command -v mongosh &> /dev/null; then
  mongosh --quiet --eval "db.adminCommand('ping')" > /dev/null 2>&1 || {
    echo -e "${RED}❌ MongoDB is not running. Please start MongoDB first.${NC}"
    echo "   Options:"
    echo "   • docker-compose up -d (from project root)"
    echo "   • brew services start mongodb-community"
    echo "   • mongod --dbpath /path/to/data"
    exit 1
  }
  echo -e "${GREEN}   ✅ MongoDB is running${NC}"
else
  echo -e "${YELLOW}   ⚠️  mongosh not found, skipping connection check${NC}"
fi

# Check if production database has data
echo -e "${YELLOW}[2/5]${NC} Checking production database..."
cd "$(dirname "$0")/../server"

PROD_COUNT=$(node -e "
  require('dotenv').config();
  const m = require('mongoose');
  m.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/mobilise_payroll_v3')
    .then(async () => {
      const c = await m.connection.db.collection('employees').countDocuments();
      console.log(c);
      await m.disconnect();
    })
    .catch(() => { console.log('0'); process.exit(0); });
" 2>/dev/null)

if [ "$PROD_COUNT" = "0" ] || [ -z "$PROD_COUNT" ]; then
  echo -e "${YELLOW}   ⚠️  Production database is empty. Seeding first...${NC}"
  node scripts/seed.js
  echo -e "${GREEN}   ✅ Production database seeded${NC}"
else
  echo -e "${GREEN}   ✅ Production database has $PROD_COUNT employees${NC}"
fi

# Create dev database with anonymized data
echo -e "${YELLOW}[3/5]${NC} Creating dev database with anonymized data..."
node scripts/create-dev-db.js

# Copy .env.development if not already configured
echo -e "${YELLOW}[4/5]${NC} Setting up dev environment config..."
if [ ! -f ".env.dev" ]; then
  cp .env.development .env.dev 2>/dev/null || true
  echo -e "${GREEN}   ✅ Created .env.dev from template${NC}"
else
  echo -e "${GREEN}   ✅ .env.dev already exists${NC}"
fi

# Install dependencies if needed
echo -e "${YELLOW}[5/5]${NC} Checking dependencies..."
cd ..
if [ ! -d "server/node_modules" ]; then
  echo "   Installing server dependencies..."
  cd server && npm install && cd ..
fi
if [ ! -d "client/node_modules" ]; then
  echo "   Installing client dependencies..."
  cd client && npm install && cd ..
fi
echo -e "${GREEN}   ✅ Dependencies ready${NC}"

echo ""
echo -e "${BOLD}${GREEN}════════════════════════════════════════════════${NC}"
echo -e "${BOLD}${GREEN}  🎉 Dev Environment Ready!${NC}"
echo -e "${BOLD}${GREEN}════════════════════════════════════════════════${NC}"
echo ""
echo "  To start the dev server:"
echo ""
echo -e "    ${BOLD}# Terminal 1 — Backend (port 5001)${NC}"
echo "    cd server"
echo "    NODE_ENV=development node -r dotenv/config src/index.js dotenv_config_path=.env.development"
echo ""
echo -e "    ${BOLD}# Terminal 2 — Frontend (port 3001)${NC}"
echo "    cd client"
echo "    VITE_API_URL=http://localhost:5001 npm run dev -- --port 3001"
echo ""
echo "  Login credentials (all passwords: Dev@1234):"
echo "    Admin:     admin"
echo "    HR:        hr"
echo "    Finance:   finance"
echo -e "    Developer: developer  ${YELLOW}← Salary & PII hidden${NC}"
echo "    Manager:   mlp093"
echo "    Employee:  <empcode>"
echo ""
echo "  All data is anonymized — safe for development!"
echo ""
