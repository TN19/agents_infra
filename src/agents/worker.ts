import { writeFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { ASTParser } from '../core/ast-parser.js';
import { deriveEntityName, toCamelCase } from '../utils/index.js';
import type { Task, CodeContext, AgentResult } from '../types/index.js';

export class WorkerAgent {
  constructor(private astParser: ASTParser) {}

  async execute(task: Task, context: CodeContext): Promise<AgentResult> {
    console.log('[WORKER] Executing code modifications:', task.id);

    if (!task.targetFile) {
      return { success: false, agentType: 'worker', error: 'targetFile is required' };
    }

    try {
      if (task.type === 'delete') {
        return this.handleDelete(task);
      }

      const newContent = this.applyModifications(task, context);
      this.writeToFile(task.targetFile, newContent);

      return {
        success: true,
        agentType: 'worker',
        output: { filePath: task.targetFile, linesModified: newContent.split('\n').length },
        metrics: { linesModified: newContent.split('\n').length, filesCreated: task.type === 'create' ? 1 : 0 }
      };
    } catch (error) {
      return { success: false, agentType: 'worker', error: error instanceof Error ? error.message : String(error) };
    }
  }

  private applyModifications(task: Task, context: CodeContext): string {
    if (task.content) return task.content;

    switch (task.type) {
      case 'create':
        return this.generateScaffold(task);
      case 'update':
        return this.applyUpdate(task, context);
      case 'refactor':
        return context.fullContent.trimEnd() + `\n\n// REFACTOR NEEDED (Task ${task.id}): ${task.description}\n`;
      default:
        return context.fullContent;
    }
  }

  private generateScaffold(task: Task): string {
    const entityName = deriveEntityName(task.targetFile);
    const isClassLike = ['class', 'service', 'agent', 'client', 'manager']
      .some(k => task.description.toLowerCase().includes(k));

    const imports = (task.dependencies ?? []).map(dep => `import {} from '${dep}';`).join('\n');
    const header = imports ? `${imports}\n\n` : '';

    if (isClassLike) {
      return `${header}export class ${entityName} {\n  constructor() {}\n\n  // TODO: ${task.description}\n}\n`;
    }

    const fnName = toCamelCase(entityName);
    return `${header}export function ${fnName}(): void {\n  // TODO: ${task.description}\n}\n`;
  }

  private applyUpdate(task: Task, context: CodeContext): string {
    if (!context.fullContent) return this.generateScaffold(task);

    try {
      const nodes = this.astParser.parseFile(task.targetFile);
      const classNode = nodes.find(n => n.type === 'class');
      if (classNode) {
        const methodName = toCamelCase(deriveEntityName(task.targetFile)) + 'Update';
        return this.astParser.injectIntoClass(
          task.targetFile,
          classNode.name,
          `${methodName}(): void {\n  // TODO: ${task.description}\n}`
        );
      }
    } catch { /* fallback below */ }

    return context.fullContent.trimEnd() + `\n\n// TODO: update — ${task.description}\n`;
  }

  private handleDelete(task: Task): AgentResult {
    if (!existsSync(task.targetFile)) {
      return { success: false, agentType: 'worker', error: `File not found: ${task.targetFile}` };
    }
    unlinkSync(task.targetFile);
    console.log('[WORKER] Deleted file:', task.targetFile);
    return { success: true, agentType: 'worker', output: { filePath: task.targetFile, deleted: true } };
  }

  private writeToFile(filePath: string, content: string): void {
    const dir = dirname(filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(filePath, content, 'utf-8');
  }
}
