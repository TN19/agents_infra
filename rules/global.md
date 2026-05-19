# Global Rules — All Agents

These rules apply to every agent in the pipeline without exception.

## Token Economy

- Never scan files to find context. Always query the vector database first.
- If VectorDB returns 0 results, then and only then fall back to direct file reads.
- Embed only what changed, not the entire codebase on every run.
- Pass the minimum context needed to the next agent — no entire file contents unless required.

## File Constraints

- No file may exceed **150 non-comment lines**.
- No file may have more than **4 import statements**.
- If either limit is reached, split responsibilities before writing more code.

## Agent Boundaries (strict)

| Agent    | Can Read | Can Write | Can Delete | Can Search DB |
|----------|----------|-----------|------------|---------------|
| Detailer | yes      | no        | no         | yes           |
| Planner  | yes      | no        | no         | yes           |
| Worker   | no       | yes       | yes        | no            |
| Verifier | yes      | no        | no         | yes (write only for embedding update) |

Violating these boundaries is a pipeline error, not a warning.

## Task Lifecycle

1. Task file starts in `tasks/pending/`
2. Orchestrator moves it to `tasks/in_progress/` before starting
3. On success → `tasks/done/` with `completedAt` timestamp
4. On failure → `tasks/failed/` with `failureReason`
5. Retry → orchestrator moves back to `tasks/pending/`

## Git Protocol

- Working tree must be clean before starting a task.
- Create branch: `task/{id}-{slug}` before any file modification.
- Commit only after Verifier passes.
- Commit format: `feat: {description} (Task #{id})`
- Never force-push. Never skip hooks.

## Quality Gate (enforced by Verifier)

Tests must pass → Lint must pass → Line limit must pass → THEN update embeddings.
If any gate fails, the task is marked `failed`. Worker never retries automatically.
