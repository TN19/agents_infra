import { PlannerAgent } from './agents/planner.js';
import { WorkerAgent } from './agents/worker.js';
import { VerifierAgent } from './agents/verifier.js';
import { OllamaClient } from './core/ollama-client.js';
import type { Task } from './types/index.js';

export class AgentOrchestrator {
  private planner: PlannerAgent;
  private worker: WorkerAgent;
  private verifier: VerifierAgent;
  private ollama: OllamaClient;

  constructor() {
    this.planner = new PlannerAgent();
    this.worker = new WorkerAgent();
    this.verifier = new VerifierAgent();
    this.ollama = new OllamaClient();
  }

  async executeTask(task: Task): Promise<void> {
    console.log('=== AGENT ORCHESTRATION START ===');
    console.log('Task ID:', task.id);

    const ollamaHealth = await this.ollama.health();
    if (!ollamaHealth) {
      throw new Error('Ollama service is not running. Start it with: ollama serve');
    }

    const planResult = await this.planner.plan(task);
    if (!planResult.success) {
      console.error('[ORCHESTRATOR] Planner failed:', planResult.error);
      return;
    }

    const context = (planResult.output as any).context;
    const workerResult = await this.worker.execute(task, context);
    if (!workerResult.success) {
      console.error('[ORCHESTRATOR] Worker failed:', workerResult.error);
      return;
    }

    const verifyResult = await this.verifier.verify(task, workerResult);
    if (!verifyResult.success) {
      console.error('[ORCHESTRATOR] Verification failed:', verifyResult.error);
      console.error('[ORCHESTRATOR] Rolling back changes...');
      return;
    }

    console.log('=== AGENT ORCHESTRATION COMPLETE ===');
    console.log('Metrics:', {
      planner: planResult.metrics,
      worker: workerResult.metrics
    });
  }
}

export * from './types/index.js';
export * from './core/ollama-client.js';
export * from './core/vector-db.js';
export * from './core/ast-parser.js';
