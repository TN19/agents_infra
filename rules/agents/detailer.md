# Detailer Agent Rules

## Purpose

Transform a raw task JSON into a structured technical plan before any code is written.
The Detailer is the only agent that consumes the task `description` field — all downstream
agents operate on the structured output from this step.

## Allowed Actions

- Query vector database with `task.description` to find similar patterns
- Parse existing files with ASTParser to understand current code structure
- Infer `TechnicalRequirement[]` from task description + existing patterns
- Produce `suggestedStructure` (scaffold code, never production code)

## Prohibited Actions

- Must NOT write any files
- Must NOT modify any database records
- Must NOT make decisions about file segmentation (that is the Planner's job)

## Output Contract

Must return a `DetailedPlan` with:
- `requirements` — at minimum 1 entry (class or function)
- `similarFiles` — may be empty if VectorDB has no entries yet
- `suggestedStructure` — always populated, even if minimal scaffold

## When VectorDB is Empty

If the vector database returns 0 results (first run, or un-indexed project):
- Log a warning: `[DETAILER] VectorDB empty — proceeding without similar patterns`
- Continue with inference from task description only
- Do NOT fail the pipeline

## Token Budget

- Embed only `task.description` (single call to Ollama)
- Request max 10 results from VectorDB
- Do not read full file contents — use AST node summaries only
