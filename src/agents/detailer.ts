import { ASTParser } from '../core/ast-parser.js';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { deriveEntityName, toCamelCase, summarizeRecords } from '../utils/index.js';
import type { Task, AgentResult, TechnicalRequirement, DetailedPlan } from '../types/index.js';

export class DetailerAgent {
  constructor(
    private ollama: OllamaClient,
    private vectorDb: VectorDB,
    private astParser: ASTParser
  ) {}

  async detail(task: Task): Promise<AgentResult> {
    console.log('[DETAILER] Analyzing task:', task.id);

    try {
      const queryEmbedding = await this.ollama.embed(task.description);
      const similarRecords = this.vectorDb.search(queryEmbedding, 10);
      const similarFiles = summarizeRecords(similarRecords);
      const requirements = this.inferRequirements(task);

      const plan: DetailedPlan = {
        task,
        requirements,
        similarFiles,
        suggestedStructure: this.buildSuggestedStructure(task, requirements, similarFiles)
      };

      console.log('[DETAILER] Requirements:', requirements.length, '| Similar files:', similarFiles.length);

      return { success: true, agentType: 'detailer', output: plan };
    } catch (error) {
      return { success: false, agentType: 'detailer', error: error instanceof Error ? error.message : String(error) };
    }
  }

  private inferRequirements(task: Task): TechnicalRequirement[] {
    const requirements: TechnicalRequirement[] = [];
    const desc = task.description.toLowerCase();
    const entityName = deriveEntityName(task.targetFile);

    if (task.type === 'create') {
      const isClass = ['class', 'service', 'agent', 'client', 'manager'].some(k => desc.includes(k));
      if (isClass) {
        requirements.push({ type: 'class', name: entityName, description: task.description });
      } else {
        const fnName = toCamelCase(entityName);
        requirements.push({ type: 'function', name: fnName, signature: `${fnName}()`, description: task.description });
      }
    }

    if (task.type === 'update' || task.type === 'refactor') {
      try {
        for (const node of this.astParser.parseFile(task.targetFile)) {
          requirements.push({
            type: node.type as 'function' | 'class',
            name: node.name,
            signature: node.signature,
            description: `Existing ${node.type} to be modified`
          });
        }
      } catch { /* file may not exist yet */ }
    }

    for (const dep of task.dependencies ?? []) {
      requirements.push({ type: 'import', name: dep, description: `Required dependency: ${dep}` });
    }

    return requirements;
  }

  private buildSuggestedStructure(
    task: Task,
    requirements: TechnicalRequirement[],
    similarFiles: Array<{ filePath: string; relevantNodes: string[] }>
  ): string {
    const lines: string[] = [];
    const entityName = deriveEntityName(task.targetFile);

    lines.push(`// ${task.targetFile} — Task ${task.id}: ${task.description}`, '');

    for (const dep of task.dependencies ?? []) lines.push(`import { ... } from '${dep}';`);
    if (task.dependencies?.length) lines.push('');

    const classReq = requirements.find(r => r.type === 'class');
    if (classReq) {
      lines.push(`export class ${classReq.name} {`, `  constructor() {}`, '', `  // TODO: ${task.description}`, '}');
    } else {
      const fnReq = requirements.find(r => r.type === 'function');
      if (fnReq) lines.push(`export function ${fnReq.signature ?? fnReq.name + '()'}: void {`, `  // TODO: ${task.description}`, '}');
    }

    if (similarFiles.length > 0) {
      lines.push('', '// Similar patterns:');
      for (const sf of similarFiles.slice(0, 3)) {
        lines.push(`//   ${sf.filePath} — ${sf.relevantNodes.slice(0, 2).join(', ')}`);
      }
    }

    return lines.join('\n');
  }
}
