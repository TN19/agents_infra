import { writeFileSync, readFileSync } from 'fs';
import type { Task, CodeContext, AgentResult } from '../types/index.js';

export class WorkerAgent {
  async execute(task: Task, context: CodeContext): Promise<AgentResult> {
    console.log('[WORKER] Executing code modifications:', task.id);

    try {
      const modifiedContent = this.applyModifications(task, context);
      this.writeToFile(task.targetFile, modifiedContent);

      const linesModified = modifiedContent.split('\n').length;

      return {
        success: true,
        agentType: 'worker',
        output: { filePath: task.targetFile, linesModified },
        metrics: { linesModified, filesCreated: 0 }
      };
    } catch (error) {
      return {
        success: false,
        agentType: 'worker',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private applyModifications(task: Task, context: CodeContext): string {
    return context.fullContent;
  }

  private writeToFile(filePath: string, content: string): void {
    writeFileSync(filePath, content, 'utf-8');
  }

  private validateScope(task: Task): void {
    if (!task.targetFile) {
      throw new Error('[WORKER] VIOLATION: Cannot proceed without explicit file scope from Planner');
    }
  }
}
