import { readFileSync } from 'fs';
import { ASTParser } from '../core/ast-parser.js';
import type { Task, CodeContext, AgentResult } from '../types/index.js';

export class PlannerAgent {
  private parser: ASTParser;

  constructor() {
    this.parser = new ASTParser();
  }

  async plan(task: Task): Promise<AgentResult> {
    console.log('[PLANNER] Starting task analysis:', task.id);

    try {
      const context = this.buildContext(task);
      const archDecisions = this.evaluateArchitecturalTriggers(task, context);

      return {
        success: true,
        agentType: 'planner',
        output: { context, archDecisions },
        metrics: { archDecisions }
      };
    } catch (error) {
      return {
        success: false,
        agentType: 'planner',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private buildContext(task: Task): CodeContext {
    const targetContent = this.readTargetFile(task.targetFile);
    const dependencies = this.extractDependencySignatures(task);

    return {
      targetFile: task.targetFile,
      fullContent: targetContent,
      dependencies
    };
  }

  private readTargetFile(filePath: string): string {
    try {
      return readFileSync(filePath, 'utf-8');
    } catch {
      return '';
    }
  }

  private extractDependencySignatures(task: Task): Array<{ filePath: string; signatures: string[] }> {
    if (!task.dependencies) return [];

    return task.dependencies.map(dep => {
      const nodes = this.parser.parseFile(dep);
      const signatures = nodes.map(n => n.signature || `${n.type}: ${n.name}`);
      return { filePath: dep, signatures };
    });
  }

  private evaluateArchitecturalTriggers(task: Task, context: CodeContext): string[] {
    const decisions: string[] = [];
    const currentLines = context.fullContent.split('\n').length;
    const estimatedNewLines = this.estimateNewLines(task);

    if (currentLines + estimatedNewLines > 150) {
      decisions.push(`[ARCH_DECISION] -> File segmentation required: ${task.targetFile} will exceed 150 lines (current: ${currentLines}, estimated: ${estimatedNewLines})`);
    }

    const importCount = this.parser.extractDependencies(task.targetFile).length;
    if (importCount > 4) {
      decisions.push(`[ARCH_DECISION] -> Coupling reduction required: ${task.targetFile} has ${importCount} imports (limit: 4)`);
    }

    return decisions;
  }

  private estimateNewLines(task: Task): number {
    return task.description.split('\n').length * 2;
  }
}
