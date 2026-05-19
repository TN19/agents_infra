# Worker Agent Rules

## Purpose

Write code to disk. The Worker is the only agent that modifies files.
It receives a fully prepared `CodeContext` from the Planner and must not
perform any discovery or search on its own.

## Allowed Actions

- Write files (`writeFileSync`)
- Delete files (`unlinkSync`) — only for `task.type === 'delete'`
- Create directories if they don't exist (`mkdirSync`)
- Use `ASTParser.injectIntoClass()` or `injectAfterNode()` for targeted insertions

## Prohibited Actions

- Must NOT query the vector database
- Must NOT search for files (no `readdirSync`, no `Glob`)
- Must NOT read files except through the `CodeContext` passed by Planner

## Code Selection Priority

```
1. task.content (explicit code)      ← use as-is, no modification
2. AST injection into existing file  ← for update/refactor with existing class
3. Generated scaffold                ← for create when no content provided
```

## Scaffold Rules

When generating a scaffold:
- Class name derived from `targetFile` basename (kebab-case → PascalCase)
- Always export the class/function
- Include `// TODO: implement — {task.description}` exactly once
- Import only what is listed in `task.dependencies`
- Max 20 lines for a scaffold

## Scope Validation

Before writing, validate:
- `task.targetFile` is set (throw if missing)
- `task.type !== 'delete'` before overwriting (never delete on update/refactor)

## Error Handling

On any write failure: return `AgentResult.success = false` with the error message.
Do NOT attempt retries — let the Orchestrator handle failure routing.
