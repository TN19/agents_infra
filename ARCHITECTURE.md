# System Architecture Documentation

## Overview

This is a local-first, zero-cost AI agent infrastructure for code indexing and autonomous task execution. Built on TypeScript/Node.js with strict architectural governance.

## Core Principles

### 1. Zero External Cost
- **Embeddings**: Ollama (nomic-embed-text) running locally
- **Vector DB**: SQLite with VSS extension
- **AST Parsing**: Babel parser (local)
- **No cloud API calls** for core operations

### 2. Strict Agent Separation (Topological Isolation)

#### Agent 1: Planner (AST Graph Mapper)
**Responsibility**: Context assembly and architectural decisions

**Allowed Operations**:
- Read source files
- Parse AST trees
- Extract dependency graphs
- Build minimal context for Worker
- Evaluate architectural triggers

**Prohibited Operations**:
- ❌ Write/edit source code
- ❌ Execute file system changes
- ❌ Run build/test commands

**Output Format**:
```typescript
{
  context: CodeContext,
  archDecisions: string[]  // Triggered rules
}
```

#### Agent 2: Worker (Code Executor)
**Responsibility**: Apply code modifications within given scope

**Allowed Operations**:
- Write new files
- Edit existing files
- Create directories
- Apply refactorings

**Prohibited Operations**:
- ❌ Search/discover files independently
- ❌ Make architectural decisions
- ❌ Read files outside provided context

**Input**: CodeContext from Planner
**Output**: Modified file paths + line counts

#### Agent 3: Verifier (QA & Index Refresher)
**Responsibility**: Validation and embedding updates

**Allowed Operations**:
- Run linters (eslint)
- Check line limits
- Trigger Ollama embedding refresh
- Update vector DB
- Run static analysis

**Prohibited Operations**:
- ❌ Fix code errors directly
- ❌ Modify source files
- ❌ Override architectural rules

**Failure Protocol**: Eject execution, return JSON error, trigger rollback

## Architectural Triggers (Automated File Creation Rules)

Files are created/split ONLY when these conditions are met:

### Trigger 1: Volume
```typescript
if (currentLines + estimatedNewLines > 150) {
  console.log('[ARCH_DECISION] -> File segmentation required');
  // Extract overflow to new module
}
```

### Trigger 2: Isolation
```typescript
if (isPureFunction && !dependsOnState) {
  console.log('[ARCH_DECISION] -> Utility extraction required');
  // Move to src/utils/
}
```

### Trigger 3: Coupling
```typescript
if (imports.length > 4) {
  console.log('[ARCH_DECISION] -> Facade pattern required');
  // Create mediator layer
}
```

## Git Protocol

### Pre-Execution Checklist
1. `git status` must show clean working directory
2. Current branch identified
3. No uncommitted changes

### Post-Execution Validation
1. `git diff --stat` for impact review
2. Line count verification
3. Lint check passed
4. Embeddings refreshed

### Commit Rules
- **When**: Only after Verifier passes all checks
- **Format**: `<type>(scope): description (Task #ID)`
- **Types**: feat, fix, refactor, docs, test
- **Example**: `feat(auth): add JWT validation layer (Task #123)`

### Rollback Protocol
```bash
# On verification failure
git checkout -- .
# Clean slate for retry
```

## Data Flow

```
Task JSON → Planner → Context
                ↓
            Worker → Modified Files
                ↓
            Verifier → Pass/Fail
                ↓
            [If Pass] → Git Commit
            [If Fail] → Rollback + Error Report
```

## File Structure

```
src/
├── agents/
│   ├── planner.ts      # Agent 1 - Context builder
│   ├── worker.ts       # Agent 2 - Code executor
│   └── verifier.ts     # Agent 3 - QA validator
├── core/
│   ├── ollama-client.ts    # Local embedding service
│   ├── vector-db.ts        # SQLite-VSS wrapper
│   └── ast-parser.ts       # Babel AST analyzer
├── types/
│   └── index.ts        # Shared interfaces
└── index.ts            # Orchestrator

data/
└── embeddings.db       # Local vector database

task.json               # Input specification
```

## Task Schema

```json
{
  "id": "unique-task-id",
  "type": "create" | "update" | "refactor" | "delete",
  "targetFile": "./src/module.ts",
  "description": "What to do",
  "dependencies": ["./src/utils/helper.ts"],
  "maxLines": 150
}
```

## Error Handling

### Planner Errors
- Missing target file → Create new with skeleton
- Circular dependencies → Error + suggest refactor
- AST parse failure → Skip file, log warning

### Worker Errors
- Write permission denied → Halt + report
- Invalid context → Return to Planner

### Verifier Errors
- Lint failure → Rollback + return error JSON
- Line limit exceeded → Rollback + trigger segmentation
- Embedding service down → Skip index update (non-fatal)

## Performance Targets

- **AST parsing**: < 100ms per file
- **Embedding generation**: < 500ms per file
- **Vector search**: < 50ms (top-5 results)
- **End-to-end task**: < 5s for simple operations

## Security

- No external network calls (except localhost:11434)
- No eval() or dynamic code execution
- File system access restricted to project root
- Git operations audited via logs

## Extension Points

To add new agent capabilities:
1. Add method to appropriate agent class
2. Update prohibited operations list
3. Add trigger condition if file creation involved
4. Update metrics tracking

**Critical**: Maintain strict separation. An agent MUST NOT call methods of another agent directly.
