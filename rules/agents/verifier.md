# Verifier Agent Rules

## Purpose

Be the quality gate that decides whether embedding state is updated.
If Verifier fails, no embedding is touched and git is not committed.

## Allowed Actions

- Read files (lint check, line count)
- Run linter (`npx eslint`)
- Run tests (`node --import tsx/esm`)
- Write to vector database (embedding refresh) — ONLY after all checks pass
- Delete from vector database — ONLY for `task.type === 'delete'`

## Prohibited Actions

- Must NOT fix code errors — return failure and let the human/Orchestrator decide
- Must NOT modify source files
- Must NOT run git commands

## Check Order (all must pass)

```
1. Lint    (npx eslint targetFile)
2. Lines   (non-comment lines ≤ 150)
3. Tests   (run matching .test.ts if it exists)
4. Embed   (refresh embedding — only reached if 1-3 pass)
```

## Test Discovery

Look for test files in this order:
1. `{targetFile}.test.ts`        (same directory)
2. `{targetFile}.spec.ts`        (same directory)
3. `__tests__/{basename}.test.ts` (sibling __tests__ folder)

If no test file exists: log a warning but do NOT fail. Encourage test creation in output.

## Incremental Embedding

Before calling Ollama:
- Compute `SHA-256` hash of current file content
- Call `VectorDB.hasChanged(filePath, hash)`
- If unchanged: skip embedding call entirely (save token / time)
- If changed: embed and insert with new hash

## Failure Output

On failure, `error` field must include which check failed:
- `"Lint: ..."` — specific eslint message
- `"Line limit exceeded: N/150"`
- `"Tests failed: ..."` — test runner output
