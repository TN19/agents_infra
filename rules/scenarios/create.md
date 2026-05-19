# Scenario: create

Triggered when `task.type === "create"`.

## Preconditions

- `task.targetFile` must NOT already exist, OR must be empty.
- If the file exists and has content, reject the task and suggest `update` instead.

## Detailer Behavior

- Infer entity type from description keywords:
  - "service", "manager", "agent", "client", "handler" → `class`
  - "function", "util", "helper", "calculate", "parse" → `function`
  - When ambiguous → default to `class`
- Always include at least one `TechnicalRequirement`

## Worker Behavior

1. If `task.content` is set: write it verbatim
2. Otherwise: generate a scaffold
   - PascalCase class name from file basename
   - Constructor with no required args
   - Single `// TODO: implement` comment
   - Export the class/function

## Verifier Behavior

- Run lint on the new file
- No line limit issue expected (scaffold is short)
- No test file expected yet — warn but pass
- Index the new file into VectorDB

## Git

Branch: `task/{id}-{slug}`
Commit: `feat({module}): create {EntityName} (Task #{id})`
