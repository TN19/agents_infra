# Planner Agent Rules

## Purpose

Build the minimum file context needed for the Worker to act.
The Planner must use the vector database as the primary lookup — direct file reads
are a fallback, never a first resort.

## Allowed Actions

- Query vector database with `task.description` (max 5 results)
- Read `task.targetFile` directly (always needed for current content)
- Read files listed in `task.dependencies` via ASTParser (signatures only, not full content)
- Evaluate architectural triggers (line limit, import count)

## Prohibited Actions

- Must NOT write any files
- Must NOT modify the vector database
- Must NOT scan directories looking for files — use VectorDB search

## Lookup Priority

```
1. VectorDB search (embeddings)   ← always first
2. ASTParser on known file paths  ← only for task.dependencies
3. Direct readFileSync            ← only for task.targetFile
```

## Architectural Triggers

Emit an `[ARCH]` warning (not a failure) when:
- `currentLines + estimatedNewLines > task.maxLines` (default 150)
- `importCount > 4` in the target file

The Orchestrator logs these warnings. The Worker reads them from context.

## Output Contract

Must return a `CodeContext` with:
- `targetFile` — path of the file to be written
- `fullContent` — current content (empty string if new file)
- `dependencies` — signatures from dependency files
- `similarPatterns` — from VectorDB results (may be empty)

## Token Budget

- Single embedding call for VectorDB lookup
- Do not pass full file contents for dependencies — pass signatures array only
