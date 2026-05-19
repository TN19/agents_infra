# Governance & Engineering Cost Protocol

## I. AGENT PERMISSION MATRIX

This matrix defines HARD BOUNDARIES between agent roles. Violations trigger immediate execution halt.

| Operation | Planner | Worker | Verifier |
|-----------|---------|--------|----------|
| Read source files | ✅ | ❌ | ✅ (read-only) |
| Parse AST | ✅ | ❌ | ❌ |
| Write/edit code | ❌ | ✅ | ❌ |
| Create files | ❌ | ✅ | ❌ |
| Run linter | ❌ | ❌ | ✅ |
| Execute git commands | ❌ | ❌ | ✅ |
| Search files (semantic) | ✅ | ❌ | ❌ |
| Update embeddings | ❌ | ❌ | ✅ |
| Make arch decisions | ✅ | ❌ | ❌ |
| Fix code errors | ❌ | ❌ | ❌ |

**Critical**: The Verifier CANNOT fix errors. It must eject and return control to the Planner.

## II. ARCHITECTURAL TRIGGER ENFORCEMENT

### Trigger 1: Volume (Line Count)
**Rule**: No file shall exceed 150 lines (excluding comments/whitespace)

**Implementation**:
```typescript
// In Planner
if (currentLines + estimatedLines > 150) {
  logArchDecision('Volume trigger activated');
  createSegmentationPlan();
}

// In Verifier
if (actualLines > 150) {
  throw new ArchitectureViolationError('Volume limit exceeded');
}
```

**Enforcement**: ESLint rule `max-lines: 150`

### Trigger 2: Isolation (Pure Functions)
**Rule**: Stateless, side-effect-free functions must be extracted to `src/utils/`

**Detection**:
```typescript
// In Planner AST analysis
if (
  node.type === 'FunctionDeclaration' &&
  !hasStateAccess(node) &&
  !hasSideEffects(node)
) {
  logArchDecision('Isolation trigger activated');
  planUtilityExtraction(node);
}
```

### Trigger 3: Coupling (Import Count)
**Rule**: No file shall import more than 4 external modules

**Detection**:
```typescript
// In Planner
const imports = extractImports(targetFile);
if (imports.length > 4) {
  logArchDecision('Coupling trigger activated');
  planFacadePattern();
}
```

**Enforcement**: Custom ESLint plugin (TODO)

## III. GIT PROTOCOL RULES

### Pre-Commit Checklist (Automated)
```typescript
class GitProtocol {
  async preCommitCheck(): Promise<boolean> {
    const status = execSync('git status --porcelain').toString();
    if (status.includes('??')) {
      throw new Error('Untracked files detected');
    }

    const diff = execSync('git diff --stat').toString();
    console.log('[GIT] Impact:', diff);

    return true;
  }
}
```

### Commit Message Format (Enforced)
**Template**: `<type>(<scope>): <description> (Task #<id>)`

**Validation**:
```regex
^(feat|fix|refactor|docs|test|chore)\(\w+\): .{10,72} \(Task #\d+\)$
```

**Examples**:
- ✅ `feat(auth): implement JWT validation (Task #123)`
- ✅ `fix(parser): handle async functions in AST (Task #124)`
- ❌ `updated stuff` (rejected)
- ❌ `feat: add feature` (missing scope & task ID)

### Rollback Automation
```typescript
class Verifier {
  async verify(task: Task): Promise<void> {
    try {
      await this.runLinter();
      await this.checkLineLimits();
      await this.refreshEmbeddings();
    } catch (error) {
      console.error('[VERIFIER] Check failed, rolling back...');
      execSync('git checkout -- .');
      throw error;
    }
  }
}
```

## IV. COST ENGINEERING PRINCIPLES

### Zero-Token Operations
All operations below MUST run locally with zero API cost:

1. **Embedding Generation**: Ollama (local)
2. **Vector Search**: SQLite-VSS (local)
3. **AST Parsing**: Babel (local)
4. **Semantic Search**: ChromaDB/local index
5. **Code Analysis**: Tree-sitter (local)

**Enforcement**: Network monitoring. Any external API call (except localhost) triggers alert.

### Resource Limits
```typescript
const RESOURCE_LIMITS = {
  maxEmbeddingBatchSize: 100,      // Files per batch
  maxASTParseSize: 10_000,         // Lines per file
  maxVectorSearchResults: 10,       // Top-K results
  maxConcurrentTasks: 3,            // Parallel agents
  embeddingTimeout: 5_000,          // ms
  astParseTimeout: 2_000            // ms
};
```

## V. FAILURE PROTOCOLS

### Planner Failure
```typescript
{
  "success": false,
  "agentType": "planner",
  "error": "AST parse failed for target file",
  "action": "Skip file, log warning, continue"
}
```

### Worker Failure
```typescript
{
  "success": false,
  "agentType": "worker",
  "error": "Write permission denied",
  "action": "Halt execution, return to Planner"
}
```

### Verifier Failure
```typescript
{
  "success": false,
  "agentType": "verifier",
  "error": "Line limit exceeded: 180/150",
  "action": "Rollback via git, return error JSON"
}
```

**Critical**: Verifier failures ALWAYS trigger `git checkout -- .`

## VI. OBSERVABILITY & LOGGING

### Structured Logging Format
```typescript
interface LogEntry {
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'ARCH_DECISION';
  agent: 'planner' | 'worker' | 'verifier';
  taskId: string;
  message: string;
  metrics?: Record<string, number>;
}
```

### Required Log Points
1. Task start/end
2. Agent transitions
3. Architectural trigger activations
4. Git operations
5. Verifier pass/fail
6. Embedding refresh events

### Example Log Output
```
[2026-05-19T10:08:23Z] INFO planner task-001 "Starting AST analysis"
[2026-05-19T10:08:24Z] ARCH_DECISION planner task-001 "Volume trigger: 180 lines projected"
[2026-05-19T10:08:25Z] INFO worker task-001 "Writing to src/auth.ts"
[2026-05-19T10:08:26Z] ERROR verifier task-001 "Lint check failed: missing semicolon"
[2026-05-19T10:08:26Z] INFO verifier task-001 "Rolling back changes"
```

## VII. EXTENSION RULES

When adding new capabilities:

### Checklist
1. [ ] Define which agent owns the operation
2. [ ] Update permission matrix (this document)
3. [ ] Add prohibited operations to other agents
4. [ ] Update trigger conditions if file creation involved
5. [ ] Add metrics tracking
6. [ ] Update tests
7. [ ] Document in ARCHITECTURE.md

### Example: Adding Code Formatting
```typescript
// ❌ WRONG: Worker auto-formats during write
class Worker {
  write(content: string) {
    const formatted = prettier.format(content); // NO!
    fs.writeFileSync(file, formatted);
  }
}

// ✅ CORRECT: Verifier runs formatter as separate check
class Verifier {
  async verify() {
    await this.runLinter();
    await this.runFormatter(); // Separate, explicit step
    await this.checkLineLimits();
  }
}
```

## VIII. AUDIT TRAIL

All architectural decisions and agent actions must be traceable:

```typescript
interface AuditEntry {
  timestamp: string;
  taskId: string;
  agentType: string;
  action: string;
  filesAffected: string[];
  triggersActivated: string[];
  outcome: 'success' | 'failure';
  rollbackPerformed: boolean;
}
```

Stored in: `data/audit-log.jsonl` (JSON Lines format)

## IX. PERFORMANCE SLAs

| Metric | Target | Hard Limit |
|--------|--------|------------|
| AST parse (per file) | 50ms | 100ms |
| Embedding generation | 300ms | 500ms |
| Vector search (top-5) | 30ms | 50ms |
| Lint check | 1s | 2s |
| End-to-end task | 3s | 10s |

**Enforcement**: Timeout handlers on all operations

## X. VERSIONING & COMPATIBILITY

- **Breaking changes**: Require major version bump
- **Agent protocol changes**: Require all three agents to update
- **Trigger rule changes**: Document in changelog + migration guide
- **Database schema changes**: Include migration script

**Governance approval required for**:
- Changing agent permission boundaries
- Modifying architectural triggers
- Adding external dependencies
- Changing Git protocol rules
