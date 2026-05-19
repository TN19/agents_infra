# Scenario: refactor

Triggered when `task.type === "refactor"`.

## Preconditions

- `task.targetFile` must already exist.
- Working tree must be clean (refactors should be isolated commits).

## Detailer Behavior

- List all existing AST nodes as requirements (they must be preserved)
- Identify what structural change is requested:
  - Extract class/function to new file → implies a second `create` task
  - Rename → update all references
  - Reduce coupling → split imports
- If refactor implies creating new files: emit a warning in `suggestedStructure`
  recommending that the human creates additional tasks for the extracted modules

## Planner Behavior

- Query VectorDB for files that import `task.targetFile` (potential impact)
- List impacted files in `similarPatterns` so the human is aware
- Emit `[ARCH]` warning listing impacted callers

## Worker Behavior

- If `task.content` provided: overwrite with refactored content
- Otherwise: append `// REFACTOR NEEDED (Task {id}): {description}` to file
  (marks the spot for the human/AI to complete)

## Verifier Behavior

- All existing tests must continue to pass (no regressions allowed)
- Line limit strictly enforced
- Embedding refreshed after success

## Git

Branch: `task/{id}-{slug}`
Commit: `refactor({module}): {description} (Task #{id})`
