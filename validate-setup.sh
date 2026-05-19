#!/bin/bash
# Setup Validation Script
# Run this after completing installation steps

echo "======================================="
echo "  VALIDATING AGENTS INFRASTRUCTURE"
echo "======================================="
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Validation functions
check_node() {
    if command -v node &> /dev/null; then
        VERSION=$(node --version)
        echo -e "${GREEN}✓${NC} Node.js installed: $VERSION"
        return 0
    else
        echo -e "${RED}✗${NC} Node.js not found"
        return 1
    fi
}

check_npm() {
    if command -v npm &> /dev/null; then
        VERSION=$(npm --version)
        echo -e "${GREEN}✓${NC} npm installed: $VERSION"
        return 0
    else
        echo -e "${RED}✗${NC} npm not found"
        return 1
    fi
}

check_ollama() {
    if command -v ollama &> /dev/null; then
        VERSION=$(ollama --version 2>&1 || echo "installed")
        echo -e "${GREEN}✓${NC} Ollama installed: $VERSION"
        return 0
    else
        echo -e "${YELLOW}⚠${NC} Ollama not installed (run ./OllamaSetup.exe)"
        return 1
    fi
}

check_ollama_service() {
    if curl -s http://localhost:11434/api/tags &> /dev/null; then
        echo -e "${GREEN}✓${NC} Ollama service running"
        return 0
    else
        echo -e "${YELLOW}⚠${NC} Ollama service not running (run: ollama serve)"
        return 1
    fi
}

check_ollama_model() {
    if curl -s http://localhost:11434/api/tags | grep -q "nomic-embed-text"; then
        echo -e "${GREEN}✓${NC} Embedding model installed"
        return 0
    else
        echo -e "${YELLOW}⚠${NC} Embedding model not found (run: ollama pull nomic-embed-text)"
        return 1
    fi
}

check_node_modules() {
    if [ -d "node_modules" ]; then
        echo -e "${GREEN}✓${NC} Dependencies installed"
        return 0
    else
        echo -e "${RED}✗${NC} Dependencies not installed (run: npm install)"
        return 1
    fi
}

check_build() {
    if [ -d "dist" ] && [ -f "dist/index.js" ]; then
        echo -e "${GREEN}✓${NC} Project compiled"
        return 0
    else
        echo -e "${RED}✗${NC} Project not compiled (run: npm run build)"
        return 1
    fi
}

check_git() {
    if [ -d ".git" ]; then
        echo -e "${GREEN}✓${NC} Git repository initialized"
        return 0
    else
        echo -e "${YELLOW}⚠${NC} Git repository not initialized (run: git init)"
        return 1
    fi
}

check_data_dir() {
    if [ -d "data" ]; then
        echo -e "${GREEN}✓${NC} Data directory exists"
        return 0
    else
        echo -e "${YELLOW}⚠${NC} Data directory not found (will be auto-created)"
        mkdir -p data
        return 0
    fi
}

check_agents() {
    AGENTS_OK=true
    if [ ! -f "src/agents/planner.ts" ]; then
        echo -e "${RED}✗${NC} Planner agent missing"
        AGENTS_OK=false
    fi
    if [ ! -f "src/agents/worker.ts" ]; then
        echo -e "${RED}✗${NC} Worker agent missing"
        AGENTS_OK=false
    fi
    if [ ! -f "src/agents/verifier.ts" ]; then
        echo -e "${RED}✗${NC} Verifier agent missing"
        AGENTS_OK=false
    fi

    if [ "$AGENTS_OK" = true ]; then
        echo -e "${GREEN}✓${NC} All 3 agents present"
        return 0
    else
        return 1
    fi
}

# Run all checks
echo "Checking prerequisites..."
echo ""

FAILED=0

check_node || ((FAILED++))
check_npm || ((FAILED++))
check_ollama || ((FAILED++))
check_ollama_service || ((FAILED++))
check_ollama_model || ((FAILED++))

echo ""
echo "Checking project structure..."
echo ""

check_node_modules || ((FAILED++))
check_build || ((FAILED++))
check_agents || ((FAILED++))
check_data_dir || ((FAILED++))
check_git || ((FAILED++))

echo ""
echo "======================================="

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ ALL CHECKS PASSED${NC}"
    echo ""
    echo "System ready for operation!"
    echo "Next: npm run dev"
    exit 0
else
    echo -e "${YELLOW}⚠ $FAILED CHECK(S) FAILED${NC}"
    echo ""
    echo "Review warnings above and complete missing steps."
    echo "See INSTALL.md for detailed instructions."
    exit 1
fi
