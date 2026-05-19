# Agents Infrastructure

Local AI agent infrastructure for token-efficient code automation. Uses Ollama embeddings (free) + SQLite vector search to locate files semantically instead of scanning, AST injection for precise code changes, and a task queue for autonomous execution.

## Architecture

```
task.json (tasks/pending/)
    │
    ▼
[Detailer]  queries VectorDB → infers TechnicalRequirements → suggestedStructure
    │
    ▼
[Planner]   queries VectorDB → reads targetFile + dependency signatures → CodeContext
    │
    ▼
[Worker]    writes code (from task.content, or scaffold, or AST injection)
    │
    ▼
[Verifier]  lint → line limit → tests → update embeddings → git commit
    │
    ▼
task.json → tasks/done/   (or tasks/failed/ on error)
```

### Agent boundaries

| Agent    | Read files | Write files | Query VectorDB | Update VectorDB |
|----------|:---:|:---:|:---:|:---:|
| Detailer | ✓  | ✗  | ✓  | ✗  |
| Planner  | ✓  | ✗  | ✓  | ✗  |
| Worker   | ✗  | ✓  | ✗  | ✗  |
| Verifier | ✓  | ✗  | ✗  | ✓  |

Full rules: `rules/global.md` and `rules/agents/`.

## Setup

### 1. Ollama (one-time)

```bash
# install from https://ollama.com/download
ollama serve
ollama pull nomic-embed-text
```

### 2. Dependencies

```bash
npm install
```

### 3. Index the codebase

```bash
npm run index-codebase
```

This generates embeddings for every function and class in `src/`, stores them in `data/embeddings.db`, skips unchanged files (hash-based), and removes orphans for deleted files.

## Usage

### Create a task

Create a JSON file in `tasks/pending/`:

```json
{
  "id": "task-001",
  "type": "create",
  "priority": "high",
  "targetFile": "./src/services/auth-service.ts",
  "description": "Create JWT authentication service",
  "dependencies": [],
  "maxLines": 150
}
```

See `tasks/examples/` for all task types (`create`, `update`, `refactor`, `delete`).

### Run

```typescript
import { AgentOrchestrator } from './src/index.js';

const orchestrator = new AgentOrchestrator();
await orchestrator.processNext(); // picks next from tasks/pending/
```

Or directly:

```typescript
await orchestrator.executeTask(task); // without queue file management
```

### Task fields

| Field | Required | Description |
|---|---|---|
| `id` | yes | unique identifier |
| `type` | yes | `create` \| `update` \| `refactor` \| `delete` |
| `targetFile` | yes | relative path to the file |
| `description` | yes | what to do (used for embedding query) |
| `content` | no | exact code to write; worker generates scaffold if absent |
| `dependencies` | no | files whose signatures the Planner should load |
| `maxLines` | no | line limit for this file (default 150) |
| `priority` | no | `low` \| `medium` \| `high` |

### Task lifecycle

```
tasks/pending/   → (orchestrator picks up)
tasks/in_progress/ → (while executing)
tasks/done/      → completedAt timestamp added
tasks/failed/    → failureReason added; retry with orchestrator.queue.retry('task-id')
```

## Commands

```bash
npm run index-codebase   # index src/ into vector DB (incremental)
npm run search "query"   # semantic search in vector DB
npm run build            # compile TypeScript
npm run lint             # ESLint
npm run dev              # run src/demo.ts with tsx watch
```

## File limits

- Max 150 non-comment lines per file
- Max 4 import statements per file

Planner emits `[ARCH]` warnings when these would be exceeded. Verifier blocks the commit if they are.

## Cost

Everything runs locally. Zero external API cost.

| Component | Tool | Cost |
|---|---|---|
| Embeddings | Ollama (nomic-embed-text) | $0 |
| Vector DB | SQLite + sqlite-vec | $0 |
| AST parsing | @babel/parser | $0 |
