# Agents Infrastructure

Local AI agent infrastructure for autonomous code automation. Uses **Ollama** (free, local) for embeddings + **SQLite** for vector search — zero external API cost.

## Quick start

```bash
# 1. Install Ollama: https://ollama.com/download
ollama serve

# 2. Install and setup (auto-installs deps, pulls model, indexes code)
npm run setup

# 3. Drop a task in tasks/pending/ and run it
npm run process
```

That's it. Claude Code reads `CLAUDE.md` for the full workflow.

---

## How it works

You describe a coding task → the agent pipeline executes it autonomously:

```
task.json  →  [Detailer]  →  [Planner]  →  [Worker]  →  [Verifier]  →  git commit
                VectorDB        VectorDB      writes       lint + tests
                query           + AST         code         + embeddings
```

1. **Detailer** — queries vector DB for similar patterns, infers technical requirements
2. **Planner** — builds file context (target file content + dependency signatures)
3. **Worker** — writes code (from `task.content`, or generated scaffold, or AST injection)
4. **Verifier** — runs ESLint, checks line limit, runs tests, updates embeddings, commits

## Task format

Create `tasks/pending/task-001-[slug].json`:

```json
{
  "id": "task-001",
  "type": "create",
  "priority": "high",
  "targetFile": "./src/services/auth.ts",
  "description": "Create JWT authentication service with sign and verify methods",
  "dependencies": ["./src/core/config.ts"]
}
```

| Field | Required | Values |
|-------|----------|--------|
| `id` | yes | unique string |
| `type` | yes | `create` `update` `refactor` `delete` |
| `targetFile` | yes | relative path |
| `description` | yes | plain text — used as embedding query |
| `content` | no | exact code to write (agent generates scaffold if absent) |
| `dependencies` | no | files whose signatures Planner should read |
| `maxLines` | no | per-file limit (default: 150) |
| `priority` | no | `low` `medium` `high` |

See `tasks/examples/` for all task types.

## Commands

| Command | Description |
|---------|-------------|
| `npm run setup` | Check environment, auto-fix what's missing |
| `npm run index` | Index `src/` into vector DB (incremental) |
| `npm run search "query"` | Semantic search across indexed code |
| `npm run process` | Run next task from `tasks/pending/` |
| `npm run build` | Compile TypeScript |
| `npm run lint` | ESLint |

## Configuration

Copy `.env.example` → `.env` and adjust:

```
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=nomic-embed-text
DB_PATH=./data/embeddings.db
TASKS_DIR=./tasks
SRC_DIR=./src
MAX_LINES=150
MAX_IMPORTS=4
```

## File limits

- Max **150 non-comment lines** per file
- Max **4 import statements** per file

Planner warns (`[ARCH]`), Verifier blocks commit if exceeded. Override per-task with `maxLines`.

## Task lifecycle

```
tasks/pending/       picked up by orchestrator (alphabetical order)
tasks/in_progress/   running (auto-cleaned after)
tasks/failed/        error — contains failureReason field
tasks/history.jsonl  one entry per completed task (local only)
```

Completed tasks are deleted — the git log is the permanent record.

## Cost

| Component | Tool | Cost |
|-----------|------|------|
| Embeddings | Ollama nomic-embed-text | $0 |
| Vector DB | SQLite + sqlite-vec | $0 |
| AST parsing | @babel/parser | $0 |
