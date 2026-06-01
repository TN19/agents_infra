import { execSync } from 'child_process';
import { DetailerAgent } from './agents/detailer.js';
import { PlannerAgent } from './agents/planner.js';
import { WorkerAgent } from './agents/worker.js';
import { VerifierAgent } from './agents/verifier.js';
import { OllamaClient } from './core/ollama-client.js';
import { VectorDB } from './core/vector-db.js';
import { ASTParser } from './core/ast-parser.js';
import { TaskQueue } from './core/task-queue.js';
import { config } from './config.js';
import type { Task } from './types/index.js';

export class AgentOrchestrator {
  private detailer: DetailerAgent;
  private planner: PlannerAgent;
  private worker: WorkerAgent;
  private verifier: VerifierAgent;
  private ollama: OllamaClient;
  private queue: TaskQueue;

  constructor(tasksRoot = config.tasks.dir) {
    const ollama = new OllamaClient();
    const vectorDb = new VectorDB(config.db.path);
    const astParser = new ASTParser();

    this.ollama = ollama;
    this.detailer = new DetailerAgent(ollama, vectorDb, astParser);
    this.planner = new PlannerAgent(ollama, vectorDb, astParser);
    this.worker = new WorkerAgent(astParser);
    this.verifier = new VerifierAgent(ollama, vectorDb);
    this.queue = new TaskQueue(tasksRoot);
  }

  async processNext(): Promise<boolean> {
    const next = this.queue.next();
    if (!next) {
      console.log('[ORCHESTRATOR] No pending tasks');
      return false;
    }

    const inProgress = this.queue.markInProgress(next);
    console.log('[ORCHESTRATOR] Picked up task:', next.task.id);

    try {
      await this.executeTask(next.task);
      this.queue.markDone(inProgress, this.lastCommitHash());
      console.log('[ORCHESTRATOR] Task done:', next.task.id);
      return true;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.queue.markFailed(inProgress, reason);
      console.error('[ORCHESTRATOR] Task failed:', next.task.id, reason);
      return false;
    }
  }

  async executeTask(task: Task): Promise<void> {
    console.log('\n=== AGENT ORCHESTRATION START ===');
    console.log('Task:', task.id, '|', task.type, '|', task.priority ?? 'no-priority');

    if (!(await this.ollama.health())) {
      throw new Error('Ollama service is not running. Start with: ollama serve');
    }

    const gitClean = this.isGitClean();
    if (gitClean) this.createTaskBranch(task);

    const detailResult = await this.detailer.detail(task);
    if (!detailResult.success) throw new Error(`Detailer failed: ${detailResult.error}`);

    const planResult = await this.planner.plan(task);
    if (!planResult.success) throw new Error(`Planner failed: ${planResult.error}`);

    const { context, archDecisions } = planResult.output as any;
    for (const d of archDecisions as string[]) console.warn('[ARCH]', d);

    const workerResult = await this.worker.execute(task, context);
    if (!workerResult.success) throw new Error(`Worker failed: ${workerResult.error}`);

    const verifyResult = await this.verifier.verify(task, workerResult);
    if (!verifyResult.success) throw new Error(`Verification failed: ${verifyResult.error}`);

    if (gitClean) this.commitTaskChanges(task);
    console.log('=== AGENT ORCHESTRATION COMPLETE ===\n');
  }

  private isGitClean(): boolean {
    try {
      return execSync('git status --porcelain', { stdio: 'pipe' }).toString().trim() === '';
    } catch {
      return false;
    }
  }

  private createTaskBranch(task: Task): void {
    const slug = task.description.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').substring(0, 40);
    const branch = `task/${task.id}-${slug}`;
    try {
      execSync(`git checkout -b ${branch}`, { stdio: 'pipe' });
      console.log('[ORCHESTRATOR] Branch created:', branch);
    } catch {
      try {
        execSync(`git checkout ${branch}`, { stdio: 'pipe' });
      } catch {
        console.warn('[ORCHESTRATOR] Could not create/switch branch:', branch);
      }
    }
  }

  private commitTaskChanges(task: Task): void {
    try {
      execSync(`git add "${task.targetFile}"`, { stdio: 'pipe' });
      const type = task.type === 'refactor' ? 'refactor' : task.type === 'delete' ? 'chore' : 'feat';
      execSync(`git commit -m "${type}: ${task.description} (Task #${task.id})"`, { stdio: 'pipe' });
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
