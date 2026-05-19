# Agents Infrastructure

Local autonomous AI indexing and automation infrastructure with zero-token embeddings.

## Architecture

### Agent Topology (Strict Separation)

1. **Planner Agent** - AST graph mapper, context builder
   - ❌ PROHIBITED: Cannot write/modify code
   - ✅ ALLOWED: Read files, analyze AST, build context

2. **Worker Agent** - Code executor
   - ❌ PROHIBITED: Cannot search files or decide scope
   - ✅ ALLOWED: Write/edit code within given scope

3. **Verifier Agent** - QA and embedding refresher
   - ❌ PROHIBITED: Cannot fix code errors
   - ✅ ALLOWED: Run linters, check limits, update embeddings

### Architectural Triggers

Files are created/split only when:
- **Volume Trigger**: File exceeds 150 lines
- **Isolation Trigger**: Pure utility needed
- **Coupling Trigger**: More than 4 imports

## Setup

### 1. Install Ollama

```bash
# Download and install
curl -Lo OllamaSetup.exe https://ollama.com/download/OllamaSetup.exe
./OllamaSetup.exe

# Pull embedding model
ollama pull nomic-embed-text
```

### 2. Start Ollama Service

```bash
ollama serve
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Build

```bash
npm run build
```

### 5. Run Demo

```bash
npm run dev
```

## Usage

Create a `task.json`:

```json
{
  "id": "task-001",
  "type": "create",
  "targetFile": "./src/my-module.ts",
  "description": "Create authentication module",
  "dependencies": ["./src/utils/crypto.ts"],
  "maxLines": 150
}
```

Execute:

```typescript
import { AgentOrchestrator } from './index.js';
const orchestrator = new AgentOrchestrator();
await orchestrator.executeTask(task);
```

## Git Protocol

- Pre-task: `git status` (must be clean)
- Post-task: `git diff --stat` (validate impact)
- Commit only after Verifier passes
- Format: `feat(module): description (Task #ID)`

## Cost Model

- **Ollama embeddings**: Local, zero API cost
- **SQLite-VSS**: Local, zero storage cost
- **AST parsing**: Local, zero compute cost
