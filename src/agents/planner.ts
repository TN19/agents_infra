import { readFileSync } from 'fs';
import { ASTParser } from '../core/ast-parser.js';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import type { Task, CodeContext, AgentResult, EmbeddingRecord } from '../types/index.js';

export class PlannerAgent {
  private parser: ASTParser;
  private ollama: OllamaClient;
  private vectorDb: VectorDB;

  constructor() {
    this.parser = new ASTParser();
    this.ollama = new OllamaClient();
    this.vectorDb = new VectorDB();
  }

  async plan(task: Task): Promise<AgentResult> {
    console.log('[PLANNER] Starting task analysis:', task.id);

    try {
      // query vector DB first to find similar patterns without file scanning
      const similarRecords = await this.querySimilarContext(task);
      const similarFiles = this.summarizeSimilarFiles(similarRecords);

      const context = this.buildContext(task, similarFiles);
      const archDecisions = this.evaluateArchitecturalTriggers(task, context);

      return {
        success: true,
        agentType: 'planner',
        output: { context, archDecisions, similarFiles },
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

  private async querySimilarContext(task: Task): Promise<EmbeddingRecord[]> {
    try {
      const embedding = await this.ollama.embed(task.description);
      return this.vectorDb.search(embedding, 5);
    } catch {
      // if ollama is down or DB empty, continue without similar context
      return [];
    }
  }

  private summarizeSimilarFiles(
    records: EmbeddingRecord[]
  ): Array<{ filePath: string; relevantNodes: string[] }> {
    const map = new Map<string, string[]>();
    for (const r of records) {
      const meta = r.metadata as any;
      const nodes = map.get(r.filePath) ?? [];
      if (meta.name) nodes.push(meta.name);
      map.set(r.filePath, nodes);
    }
    return Array.from(map.entries()).map(([filePath, relevantNodes]) => ({ filePath, relevantNodes }));
  }

  private buildContext(
    task: Task,
    similarFiles: Array<{ filePath: string; relevantNodes: string[] }>
  ): CodeContext {
    const targetContent = this.readTargetFile(task.targetFile);
    const dependencies = this.extractDependencySignatures(task);

    return {
      targetFile: task.targetFile,
      fullContent: targetContent,
      dependencies,
      similarPatterns: similarFiles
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
      try {
        const nodes = this.parser.parseFile(dep);
        const signatures = nodes.map(n => n.signature ?? `${n.type}: ${n.name}`);
        return { filePath: dep, signatures };
      } catch {
        return { filePath: dep, signatures: [] };
      }
    });
  }

  private evaluateArchitecturalTriggers(task: Task, context: CodeContext): string[] {
    const decisions: string[] = [];
    const currentLines = context.fullContent.split('\n').length;
    const estimatedNewLines = task.description.split('\n').length * 2;

    if (currentLines + estimatedNewLines > (task.maxLines ?? 150)) {
      decisions.push(
        `[ARCH] File segmentation required: ${task.targetFile} will exceed limit ` +
        `(current: ${currentLines}, est. new: ${estimatedNewLines})`
      );
    }

    const importCount = this.parser.extractDependencies(task.targetFile).length;
    if (importCount > 4) {
      decisions.push(
        `[ARCH] Coupling reduction required: ${task.targetFile} has ${importCount} imports (limit: 4)`
      );
    }

    return decisions;
  }
}
