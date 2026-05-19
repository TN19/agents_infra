import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { ASTParser } from '../core/ast-parser.js';
import type { Task, AgentResult, TechnicalRequirement, DetailedPlan, EmbeddingRecord } from '../types/index.js';

export class DetailerAgent {
  private ollama: OllamaClient;
  private vectorDb: VectorDB;
  private astParser: ASTParser;

  constructor() {
    this.ollama = new OllamaClient();
    this.vectorDb = new VectorDB();
    this.astParser = new ASTParser();
  }

  async detail(task: Task): Promise<AgentResult> {
    console.log('[DETAILER] Analyzing task:', task.id);

    try {
      const queryEmbedding = await this.ollama.embed(task.description);
      const similarRecords = this.vectorDb.search(queryEmbedding, 10);

      const similarFiles = this.buildSimilarFilesSummary(similarRecords);
      const requirements = this.inferRequirements(task);
      const suggestedStructure = this.buildSuggestedStructure(task, requirements, similarFiles);

      const plan: DetailedPlan = {
        task,
        requirements,
        similarFiles,
        suggestedStructure
      };

      console.log('[DETAILER] Requirements identified:', requirements.length);
      console.log('[DETAILER] Similar patterns found in:', similarFiles.length, 'files');

      return {
        success: true,
        agentType: 'detailer',
        output: plan
      };
    } catch (error) {
      return {
        success: false,
        agentType: 'detailer',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private buildSimilarFilesSummary(
    records: EmbeddingRecord[]
  ): Array<{ filePath: string; relevantNodes: string[] }> {
    const fileMap = new Map<string, string[]>();

    for (const record of records) {
      const meta = record.metadata as any;
      const existing = fileMap.get(record.filePath) ?? [];
      if (meta.name) existing.push(`${meta.type ?? 'symbol'}: ${meta.name}`);
      fileMap.set(record.filePath, existing);
    }

    return Array.from(fileMap.entries()).map(([filePath, relevantNodes]) => ({
      filePath,
      relevantNodes
    }));
  }

  private inferRequirements(task: Task): TechnicalRequirement[] {
    const requirements: TechnicalRequirement[] = [];
    const desc = task.description.toLowerCase();
    const entityName = this.deriveEntityName(task.targetFile);

    if (task.type === 'create') {
      const isClass =
        desc.includes('class') ||
        desc.includes('service') ||
        desc.includes('agent') ||
        desc.includes('client') ||
        desc.includes('manager');

      if (isClass) {
        requirements.push({
          type: 'class',
          name: entityName,
          description: task.description
        });
      } else {
        requirements.push({
          type: 'function',
          name: this.toCamelCase(entityName),
          signature: `${this.toCamelCase(entityName)}()`,
          description: task.description
        });
      }
    }

    if (task.type === 'update' || task.type === 'refactor') {
      const nodes = this.safeParseFile(task.targetFile);
      for (const node of nodes) {
        requirements.push({
          type: node.type as 'function' | 'class',
          name: node.name,
          signature: node.signature,
          description: `Existing ${node.type} to be modified`
        });
      }
    }

    if (task.dependencies && task.dependencies.length > 0) {
      for (const dep of task.dependencies) {
        requirements.push({
          type: 'import',
          name: dep,
          description: `Required dependency: ${dep}`
        });
      }
    }

    return requirements;
  }

  private buildSuggestedStructure(
    task: Task,
    requirements: TechnicalRequirement[],
    similarFiles: Array<{ filePath: string; relevantNodes: string[] }>
  ): string {
    const lines: string[] = [];
    const entityName = this.deriveEntityName(task.targetFile);

    lines.push(`// ${task.targetFile}`);
    lines.push(`// Task ${task.id}: ${task.description}`);
    lines.push('');

    if (task.dependencies && task.dependencies.length > 0) {
      for (const dep of task.dependencies) {
        lines.push(`import { ... } from '${dep}';`);
      }
      lines.push('');
    }

    const classReq = requirements.find(r => r.type === 'class');
    if (classReq) {
      lines.push(`export class ${classReq.name} {`);
      lines.push(`  constructor() {}`);
      lines.push('');
      lines.push(`  // TODO: implement ${task.description}`);
      lines.push('}');
    } else {
      const fnReq = requirements.find(r => r.type === 'function');
      if (fnReq) {
        lines.push(`export function ${fnReq.signature ?? fnReq.name + '()'}: void {`);
        lines.push(`  // TODO: implement ${task.description}`);
        lines.push('}');
      }
    }

    if (similarFiles.length > 0) {
      lines.push('');
      lines.push('// Similar patterns found in:');
      for (const sf of similarFiles.slice(0, 3)) {
        lines.push(`//   ${sf.filePath} — ${sf.relevantNodes.slice(0, 2).join(', ')}`);
      }
    }

    return lines.join('\n');
  }

  private safeParseFile(filePath: string) {
    try {
      return this.astParser.parseFile(filePath);
    } catch {
      return [];
    }
  }

  private deriveEntityName(filePath: string): string {
    const base = filePath.split('/').pop()?.replace(/\.ts$/, '') ?? 'Module';
    return base
      .split(/[-_]/)
      .map(p => p.charAt(0).toUpperCase() + p.slice(1))
      .join('');
  }

  private toCamelCase(pascal: string): string {
    return pascal.charAt(0).toLowerCase() + pascal.slice(1);
  }
}
