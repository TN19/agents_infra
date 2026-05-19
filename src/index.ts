import { execSync } from 'child_process';
import { DetailerAgent } from './agents/detailer.js';
import { PlannerAgent } from './agents/planner.js';
import { WorkerAgent } from './agents/worker.js';
import { VerifierAgent } from './agents/verifier.js';
import { OllamaClient } from './core/ollama-client.js';
import { TaskQueue } from './core/task-queue.js';
import type { Task } from './types/index.js';

export class AgentOrchestrator {
  private detailer: DetailerAgent;
  private planner: PlannerAgent;
  private worker: WorkerAgent;
  private verifier: VerifierAgent;
  private ollama: OllamaClient;
  private queue: TaskQueue;

  constructor(tasksRoot = './tasks') {
    this.detailer = new DetailerAgent();
    this.planner = new PlannerAgent();
    this.worker = new WorkerAgent();
    this.verifier = new VerifierAgent();
    this.ollama = new OllamaClient();
    this.queue = new TaskQueue(tasksRoot);
  }

  // process the next pending task from tasks/pending/
  async processNext(): Promise<boolean> {
    const next = this.queue.next();
    if (!next) {
      console.log('[ORCHESTRATOR] No pending tasks in tasks/pending/');
      return false;
    }

    const inProgress = this.queue.markInProgress(next);
    console.log('[ORCHESTRATOR] Picked up task:', next.task.id, '→ in_progress');

    try {
      await this.executeTask(next.task);
      const commit = this.lastCommitHash();
      this.queue.markDone(inProgress, commit);
      console.log('[ORCHESTRATOR] Task done:', next.task.id, '→ history.jsonl');
      return true;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.queue.markFailed(inProgress, reason);
      console.error('[ORCHESTRATOR] Task failed:', next.task.id, '→ tasks/failed/', reason);
      return false;
    }
  }

  // execute a task directly (without queue file management)
  async executeTask(task: Task): Promise<void> {
    console.log('\n=== AGENT ORCHESTRATION START ===');
    console.log('Task:', task.id, '|', task.type, '|', task.priority ?? 'no-priority');

    const ollamaHealth = await this.ollama.health();
    if (!ollamaHealth) {
      throw new Error('Ollama service is not running. Start it with: ollama serve');
    }

    const gitClean = this.ensureGitClean();
    if (gitClean) {
      this.createTaskBranch(task);
    } else {
      console.warn('[ORCHESTRATOR] Working tree is not clean — skipping branch creation');
    }

    // Phase 1: detail task into technical requirements
    const detailResult = await this.detailer.detail(task);
    if (!detailResult.success) {
      throw new Error(`Detailer failed: ${detailResult.error}`);
    }

    // Phase 2: build file context (VectorDB + AST)
    const planResult = await this.planner.plan(task);
    if (!planResult.success) {
      throw new Error(`Planner failed: ${planResult.error}`);
    }

    const context = (planResult.output as any).context;
    const archDecisions = (planResult.output as any).archDecisions as string[];

    if (archDecisions.length > 0) {
      console.warn('[ORCHESTRATOR] Architectural warnings:');
      for (const d of archDecisions) console.warn(' ', d);
    }

    // Phase 3: write code
    const workerResult = await this.worker.execute(task, context);
    if (!workerResult.success) {
      throw new Error(`Worker failed: ${workerResult.error}`);
    }

    // Phase 4: lint + tests + embedding refresh
    const verifyResult = await this.verifier.verify(task, workerResult);
    if (!verifyResult.success) {
      throw new Error(`Verification failed: ${verifyResult.error}`);
    }

    // Phase 5: commit after all gates pass
    if (gitClean) {
      this.commitTaskChanges(task);
    }

    console.log('=== AGENT ORCHESTRATION COMPLETE ===\n');
  }

  private ensureGitClean(): boolean {
    try {
      const status = execSync('git status --porcelain', { stdio: 'pipe' }).toString().trim();
      return status === '';
    } catch {
      return false;
    }
  }

  private createTaskBranch(task: Task): void {
    const slug = task.description
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 40);
    const branch = `task/${task.id}-${slug}`;

    try {
      execSync(`git checkout -b ${branch}`, { stdio: 'pipe' });
      console.log('[ORCHESTRATOR] Branch created:', branch);
    } catch {
      try {
        execSync(`git checkout ${branch}`, { stdio: 'pipe' });
        console.log('[ORCHESTRATOR] Switched to branch:', branch);
      } catch {
        console.warn('[ORCHESTRATOR] Could not create/switch to branch:', branch);
      }
    }
  }

  private commitTaskChanges(task: Task): void {
    try {
      execSync(`git add "${task.targetFile}"`, { stdio: 'pipe' });
      const type = task.type === 'refactor' ? 'refactor' : task.type === 'delete' ? 'chore' : 'feat';
      const msg = `${type}: ${task.description} (Task #${task.id})`;
      execSync(`git commit -m "${msg}"`, { stdio: 'pipe' });
      console.log('[ORCHESTRATOR] Committed:', msg);
    } catch (error: any) {
      console.warn('[ORCHESTRATOR] Git commit skipped:', error.message);
    }
  }

  private lastCommitHash(): string {
    try {
      return execSync('git rev-parse --short HEAD', { stdio: 'pipe' }).toString().trim();
    } catch {
      return '';
    }
  }
}

export * from './types/index.js';
export * from './core/ollama-client.js';
export * from './core/vector-db.js';
export * from './core/ast-parser.js';
export * from './core/task-queue.js';
export * from './agents/detailer.js';
