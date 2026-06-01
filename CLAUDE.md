# Agent Orchestrator — Claude Code Instructions

This project is a **local AI agent infrastructure** that uses a vector database (SQLite + Ollama embeddings) to autonomously execute code tasks token-efficiently. Claude Code reads this file to know exactly how to operate.

---

## Trigger: "inicia [nome do projeto], objetivo é [descrição]"

When the user says this (or any equivalent), follow these steps in order:

### Step 1 — Run setup check
```bash
npm run setup
```
This auto-fixes: `.env`, `node_modules`, directories, Ollama model pull, TypeScript build, and initial DB indexing.

- If setup exits with `[FAIL]`, report the blocking issue to the user and stop.
- If setup exits with `[WARN]`, continue but tell the user what to fix manually.

### Step 2 — Gather missing information
Ask the user only for what you don't yet know:

| Info | Ask if missing |
|------|----------------|
| Target file path | Yes — e.g. `src/services/auth.ts` |
| Task type | Only if unclear — `create`, `update`, `refactor`, `delete` |
| Dependencies | Only if the task clearly needs other files |

Do not ask for things already stated in the objective.

### Step 3 — Create the initial task
Create a JSON file at `tasks/pending/task-001-[slug].json`:

```json
{
  "id": "task-001",
  "type": "create",
  "priority": "high",
  "targetFile": "./src/[path].ts",
  "description": "[user objective verbatim or paraphrased]",
  "dependencies": []
}
```

Naming rule: `task-{NNN}-{kebab-slug}.json` — NNN is zero-padded (001, 002…), controls execution order.

### Step 4 — Run the task
```bash
npm run process
```
This picks the first file in `tasks/pending/` (alphabetical order) and runs the 4-agent pipeline.

### Step 5 — Report to user
Tell the user:
- What file was created or modified
- Whether it passed verification (lint + line limit + tests)
- The git branch and commit created (if working tree was clean)
- Any `[ARCH]` warnings (file will exceed line or import limits)

If it failed: show the error from `tasks/failed/` and ask if they want to retry.

---

## Task JSON reference

```json
{
  "id": "task-001",
  "type": "create | update | refactor | delete",
  "priority": "low | medium | high",
  "targetFile": "./src/path/to/file.ts",
  "description": "What to do — used as the embedding query",
  "dependencies": ["./src/core/other.ts"],
  "maxLines": 150,
  "content": "optional: exact code to write; agent generates scaffold if absent"
}
```

## Available commands

| Command | What it does |
|---------|-------------|
| `npm run setup` | Check + auto-fix environment |
| `npm run index` | Index `src/` into vector DB (incremental, hash-based) |
| `npm run search "query"` | Semantic search across indexed code |
| `npm run process` | Run next task from `tasks/pending/` |
| `npm run build` | Compile TypeScript |
| `npm run lint` | ESLint check |

## Task lifecycle

```
tasks/pending/      → orchestrator picks next file (alphabetical)
tasks/in_progress/  → moved here while running (auto-cleaned)
tasks/failed/       → moved here on error, contains failureReason
tasks/history.jsonl → one line per completed task (local only, gitignored)
```

Completed tasks are **deleted** — git log is the permanent record.

## Agent pipeline

```
[Detailer]  → queries VectorDB → infers requirements
[Planner]   → queries VectorDB → reads target file + dependency signatures
[Worker]    → writes code (from task.content, or generated scaffold, or AST injection)
[Verifier]  → lint → line limit check → tests → update embeddings → git commit
```

## File limits (enforced by Verifier)
- Max 150 non-comment lines per file (override with `maxLines` in task)
- Max 4 import statements per file
- Planner emits `[ARCH]` warnings when limits would be exceeded

## Config (.env)

All settings can be overridden in `.env`. Copy from `.env.example`:

```
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=nomic-embed-text
DB_PATH=./data/embeddings.db
TASKS_DIR=./tasks
SRC_DIR=./src
MAX_LINES=150
MAX_IMPORTS=4
```

## Examples — see `tasks/examples/`
- `task-001-create-auth-service.json` — create a new class
- `task-002-update-planner-cache.json` — update existing class
- `task-003-refactor-vector-db.json` — refactor
- `task-004-create-logger.json` — create a function
