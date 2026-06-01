import { readFileSync } from 'fs';
import { ASTParser } from '../core/ast-parser.js';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { summarizeRecords } from '../utils/index.js';
import { config } from '../config.js';
import type { Task, CodeContext, AgentResult } from '../types/index.js';

export class PlannerAgent {
  constructor(
    private ollama: OllamaClient,
    private vectorDb: VectorDB,
    private astParser: ASTParser
  ) {}

  async plan(task: Task): Promise<AgentResult> {
    console.log('[PLANNER] Starting task analysis:', task.id);

    try {
      const similarRecords = await this.querySimilarContext(task);
      const similarFiles = summarizeRecords(similarRecords);
      const context = this.buildContext(task, similarFiles);
      const archDecisions = this.evaluateArchitecturalTriggers(task, context);

      return {
        success: true,
        agentType: 'planner',
        output: { context, archDecisions, similarFiles },
        metrics: { archDecisions }
      };
    } catch (error) {
      return { success: false, agentType: 'planner', error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async querySimilarContext(task: Task) {
    try {
      return this.vectorDb.search(await this.ollama.embed(task.description), 5);
    } catch {
      return [];
    }
  }

  private buildContext(
    task: Task,
    similarFiles: Array<{ filePath: string; relevantNodes: string[] }>
  ): CodeContext {
    let fullContent = '';
    try { fullContent = readFileSync(task.targetFile, 'utf-8'); } catch { /* new file */ }

    const dependencies = (task.dependencies ?? []).map(dep => {
      try {
        const signatures = this.astParser.parseFile(dep).map(n => n.signature ?? `${n.type}: ${n.name}`);
        return { filePath: dep, signatures };
      } catch {
        return { filePath: dep, signatures: [] };
      }
    });

    return { targetFile: task.targetFile, fullContent, dependencies, similarPatterns: similarFiles };
  }

  private evaluateArchitecturalTriggers(task: Task, context: CodeContext): string[] {
    const decisions: string[] = [];
    const currentLines = context.fullContent.split('\n').length;
    const estimatedNewLines = task.description.split('\n').length * 2;

    if (currentLines + estimatedNewLines > (task.maxLines ?? config.limits.maxLines)) {
      decisions.push(
        `[ARCH] File will exceed line limit: ${task.targetFile} ` +
        `(current: ${currentLines}, est. new: ${estimatedNewLines})`
      );
    }

    try {
      const importCount = this.astParser.extractDependencies(task.targetFile).length;
      if (importCount > config.limits.maxImports) {
        decisions.push(`[ARCH] Too many imports: ${task.targetFile} has ${importCount} (limit: ${config.limits.maxImports})`);
      }
    } catch { /* file may not exist */ }

    return decisions;
  }
}
