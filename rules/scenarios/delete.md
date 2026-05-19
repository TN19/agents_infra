# Scenario: delete

Triggered when `task.type === "delete"`.

## Preconditions

- `task.targetFile` must exist on disk.
- No other file in the codebase may import `task.targetFile` (otherwise delete
  will break the build). Planner must verify this via VectorDB metadata before proceeding.

## Detailer Behavior

- Query VectorDB for all files that reference `task.targetFile` in their `dependencies`
- If any callers found: block the task and list callers in `suggestedStructure`
  with message: "Remove imports from these files first, then retry delete."
- If no callers: proceed

## Planner Behavior

- Confirm the file exists
- Check import graph via `ASTParser.extractDependencies()` on nearby files
- Pass `fullContent: ''` in context (file will be gone after Worker runs)

## Worker Behavior

- Call `unlinkSync(task.targetFile)`
- Create parent directory is never needed (file exists, so directory exists)
- Do NOT write any replacement file

## Verifier Behavior

- Skip lint and line checks (file no longer exists)
- Call `VectorDB.deleteByFilePath(task.targetFile)` to remove orphaned embeddings
- Return success immediately after DB cleanup

## Git

Branch: `task/{id}-{slug}`
Commit: `chore({module}): delete {filename} (Task #{id})`
