# Quick Start Guide (5 Minutes)

## Prerequisites Check

```bash
node --version   # Should be v18+
npm --version    # Should be v9+
```

## Installation (One-Time)

### Step 1: Install Ollama (Windows)

```bash
# The installer is already downloaded
./OllamaSetup.exe
```

Or use PowerShell (as Administrator):
```powershell
.\setup-ollama.ps1
```

### Step 2: Start Ollama Service

```bash
# In a new terminal (keep running)
ollama serve
```

### Step 3: Pull Embedding Model

```bash
# In another terminal
ollama pull nomic-embed-text
```

**Verification**:
```bash
curl http://localhost:11434/api/tags
# Should return JSON with "nomic-embed-text"
```

### Step 4: Validate Setup

```bash
./validate-setup.sh
# Should show all green checkmarks
```

## First Run

### Create Your First Task

Copy the example:
```bash
cp task.example.json task.json
```

Edit `task.json`:
```json
{
  "id": "my-first-task",
  "type": "create",
  "targetFile": "./src/calculator.ts",
  "description": "Create a simple calculator with add/subtract",
  "maxLines": 150
}
```

### Execute the Task

```bash
npm run dev
```

You should see:
```
=== AGENT ORCHESTRATION START ===
[PLANNER] Starting task analysis: my-first-task
[WORKER] Executing code modifications...
[VERIFIER] Starting verification...
=== AGENT ORCHESTRATION COMPLETE ===
```

## Understanding the Output

### Agent Logs

- `[PLANNER]`: Context building, AST analysis
- `[WORKER]`: File writes/edits
- `[VERIFIER]`: Lint checks, line limits, embedding refresh
- `[ARCH_DECISION]`: Triggered architectural rules

### Git Integration

Check changes:
```bash
git status
git diff
```

If Verifier passed, commit:
```bash
git commit -m "feat(calc): add calculator module (Task #my-first-task)"
```

## Common Use Cases

### 1. Create New Module

```json
{
  "id": "auth-001",
  "type": "create",
  "targetFile": "./src/auth.ts",
  "description": "Implement JWT authentication",
  "maxLines": 150
}
```

### 2. Refactor Existing File

```json
{
  "id": "refactor-001",
  "type": "refactor",
  "targetFile": "./src/legacy.ts",
  "description": "Extract user validation to utils",
  "dependencies": ["./src/utils/validator.ts"]
}
```

### 3. Update with Dependencies

```json
{
  "id": "update-001",
  "type": "update",
  "targetFile": "./src/api.ts",
  "description": "Add error handling middleware",
  "dependencies": [
    "./src/utils/errors.ts",
    "./src/middleware/logger.ts"
  ]
}
```

## Observing Architectural Triggers

### Volume Trigger (Auto File Split)

If your task will create a file > 150 lines:
```
[ARCH_DECISION] -> File segmentation required: src/large.ts will exceed 150 lines
```

The system will automatically plan to split it.

### Isolation Trigger (Utility Extraction)

Pure functions detected:
```
[ARCH_DECISION] -> Utility extraction required: isPalindrome is stateless
```

Will be moved to `src/utils/`.

### Coupling Trigger (Facade Creation)

Too many imports:
```
[ARCH_DECISION] -> Facade pattern required: src/complex.ts has 7 imports (limit: 4)
```

A mediator layer will be created.

## Troubleshooting

### "Ollama service is not running"

**Solution**:
```bash
# Start Ollama in background
start ollama serve
# Or on macOS/Linux
ollama serve &
```

### "Line limit exceeded"

The Verifier will automatically rollback:
```
[VERIFIER] Line limit exceeded: 180/150
[VERIFIER] Rolling back changes...
```

Fix by breaking the file into smaller modules.

### "AST parse failed"

Check for syntax errors in the target file:
```bash
npm run lint
```

## Advanced: Programmatic Usage

```typescript
import { AgentOrchestrator } from './dist/index.js';

const orchestrator = new AgentOrchestrator();

await orchestrator.executeTask({
  id: 'dynamic-001',
  type: 'create',
  targetFile: './src/generated.ts',
  description: 'Auto-generated module',
  maxLines: 150
});
```

## Metrics & Observability

After execution, check:

1. **Vector DB**: `data/embeddings.db`
   - Contains semantic index of all code

2. **Git Log**: `git log --oneline`
   - Audit trail of changes

3. **Line Counts**: 
   ```bash
   wc -l src/**/*.ts
   ```

## Next Steps

- Read [ARCHITECTURE.md](ARCHITECTURE.md) for design principles
- Review [GOVERNANCE.md](GOVERNANCE.md) for enforcement rules
- Check [INSTALL.md](INSTALL.md) for detailed setup

## Cost Breakdown

| Operation | Cost | Why |
|-----------|------|-----|
| Embedding generation | $0.00 | Ollama local |
| Vector storage | $0.00 | SQLite local |
| AST parsing | $0.00 | Babel local |
| Code search | $0.00 | Local index |
| **Total per task** | **$0.00** | 100% local |

No API keys, no cloud costs, no usage limits.

## Support

- **Setup Issues**: See [INSTALL.md](INSTALL.md)
- **Architecture Questions**: See [ARCHITECTURE.md](ARCHITECTURE.md)
- **Governance Rules**: See [GOVERNANCE.md](GOVERNANCE.md)
- **Bug Reports**: Check GitHub issues
