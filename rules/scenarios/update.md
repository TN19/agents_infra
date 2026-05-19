# Scenario: update

Triggered when `task.type === "update"`.

## Preconditions

- `task.targetFile` must already exist with content.
- If the file does not exist, reject and suggest `create` instead.

## Detailer Behavior

- Parse existing AST nodes from `task.targetFile` and list them as existing requirements
- Identify what is being added (new method, new field, new export)
- Check if adding the new code will exceed 150 lines → flag in `suggestedStructure`

## Planner Behavior

- Read full current content of `task.targetFile`
- Query VectorDB for similar update patterns in the codebase
- Emit `[ARCH]` warning if new content would exceed line limit

## Worker Behavior

1. If `task.content` provided: overwrite file with it
2. Otherwise: use AST injection
   - Find existing class via `ASTParser.parseFile()`
   - Inject new method at end of class body via `injectIntoClass()`
   - If no class found: append to end of file with separator comment

## Verifier Behavior

- Lint + line limit (stricter: file already exists, must not regress)
- Run existing test file if present — failure blocks commit
- Update embedding only if tests pass

## Git

Branch: `task/{id}-{slug}`
Commit: `feat({module}): update {EntityName} (Task #{id})`
