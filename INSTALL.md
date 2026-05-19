# Installation Guide

## Prerequisites

- **Node.js**: v18+ (v22 recommended)
- **npm**: v9+
- **Git**: For version control
- **Windows 10+**: For Ollama installation

## Step-by-Step Setup

### 1. Install Ollama

#### Option A: Automated (PowerShell as Administrator)
```powershell
.\setup-ollama.ps1
```

#### Option B: Manual
```bash
# The installer is already downloaded (419MB)
./OllamaSetup.exe

# After installation, start the service
ollama serve

# In a new terminal, pull the embedding model
ollama pull nomic-embed-text
```

**Verification**:
```bash
# Check if Ollama is running
curl http://localhost:11434/api/tags

# Should return JSON with installed models
```

### 2. Install Project Dependencies

```bash
npm install
```

This installs:
- TypeScript compiler
- Babel parser (AST analysis)
- SQLite with VSS extension
- ESLint with strict rules

### 3. Build the Project

```bash
npm run build
```

This creates the `dist/` directory with compiled JavaScript.

### 4. Initialize the Database

```bash
# Create data directory
mkdir -p data

# Database will auto-initialize on first run
```

### 5. Run the Demo

```bash
npm run dev
```

This will:
1. Check Ollama health
2. Execute example task
3. Show agent execution logs

## Verify Installation

### Check All Services

```bash
# 1. Ollama running
curl http://localhost:11434/api/tags

# 2. TypeScript compiled
ls dist/

# 3. Database directory exists
ls data/

# 4. Run build check
npm run build

# 5. Run linter
npm run lint
```

## Common Issues

### Ollama Not Starting

**Symptom**: `Error: Ollama service is not running`

**Solution**:
```bash
# Manually start Ollama in background
start ollama serve

# Or install as Windows service (from admin PowerShell)
ollama install
```

### Port 11434 Already in Use

**Solution**:
```bash
# Find process using port
netstat -ano | findstr :11434

# Kill the process (replace PID)
taskkill /PID <PID> /F

# Restart Ollama
ollama serve
```

### TypeScript Compilation Errors

**Solution**:
```bash
# Clean and rebuild
rm -rf dist node_modules
npm install
npm run build
```

### SQLite VSS Not Loading

**Symptom**: `Error: vss0 module not found`

**Solution**:
```bash
# Reinstall sqlite-vss
npm uninstall sqlite-vss
npm install sqlite-vss --save
```

## Architecture Validation

After installation, verify the strict agent separation:

```bash
# This should show 3 separate agent files
ls src/agents/

# Output:
# planner.ts  - Context builder (no code writes)
# worker.ts   - Code executor (no searches)
# verifier.ts - QA validator (no fixes)
```

## Next Steps

1. **Read Architecture**: `ARCHITECTURE.md`
2. **Create Task**: Copy `task.example.json` to `task.json`
3. **Execute**: `npm run dev`
4. **Review Output**: Check `data/embeddings.db` and git logs

## Uninstall

```bash
# Stop Ollama
taskkill /IM ollama.exe /F

# Remove project
cd ..
rm -rf agents_infra

# Uninstall Ollama (optional)
# Go to: Settings > Apps > Ollama > Uninstall
```

## Performance Benchmarks

After installation, run a quick benchmark:

```bash
# Start Ollama
ollama serve

# Generate test embedding
time ollama run nomic-embed-text "test text"

# Should complete in < 500ms
```

## Support

- **Ollama Issues**: https://github.com/ollama/ollama/issues
- **Project Issues**: Create issue in repository
- **Architecture Questions**: See `ARCHITECTURE.md`
