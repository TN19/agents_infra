import { writeFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { ASTParser } from '../core/ast-parser.js';
import type { Task, CodeContext, AgentResult } from '../types/index.js';

export class WorkerAgent {
  private astParser: ASTParser;

  constructor() {
    this.astParser = new ASTParser();
  }

  async execute(task: Task, context: CodeContext): Promise<AgentResult> {
    console.log('[WORKER] Executing code modifications:', task.id);

    this.validateScope(task);

    try {
      if (task.type === 'delete') {
        return this.handleDelete(task);
      }

      const newContent = this.applyModifications(task, context);
      this.writeToFile(task.targetFile, newContent);

      const linesModified = newContent.split('\n').length;

      return {
        success: true,
        agentType: 'worker',
        output: { filePath: task.targetFile, linesModified },
        metrics: { linesModified, filesCreated: task.type === 'create' ? 1 : 0 }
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
    // explicit content provided — use it directly
    if (task.content) {
      return task.content;
    }

    switch (task.type) {
      case 'create':
        return this.generateScaffold(task);

      case 'update':
        return this.applyUpdate(task, context);

      case 'refactor':
        return this.applyRefactor(task, context);

      default:
        return context.fullContent;
    }
  }

  private generateScaffold(task: Task): string {
    const entityName = this.deriveEntityName(task.targetFile);
    const isClassLike =
      task.description.toLowerCase().includes('class') ||
      task.description.toLowerCase().includes('service') ||
      task.description.toLowerCase().includes('agent') ||
      task.description.toLowerCase().includes('client') ||
      task.description.toLowerCase().includes('manager');

    const imports = (task.dependencies ?? [])
      .map(dep => `import {} from '${dep}';`)
      .join('\n');

    const header = imports ? `${imports}\n\n` : '';

    if (isClassLike) {
      return (
        `${header}export class ${entityName} {\n` +
        `  constructor() {}\n\n` +
        `  // TODO: implement — ${task.description}\n` +
        `}\n`
      );
    }

    const fnName = this.toCamelCase(entityName);
    return (
      `${header}export function ${fnName}(): void {\n` +
      `  // TODO: implement — ${task.description}\n` +
      `}\n`
    );
  }

  private applyUpdate(task: Task, context: CodeContext): string {
    if (!context.fullContent) {
      return this.generateScaffold(task);
    }

    // use AST injection to append a new method to the first class found
    const nodes = this.safeParseFile(task.targetFile);
    const classNode = nodes.find(n => n.type === 'class');

    if (classNode) {
      const methodName = this.toCamelCase(this.deriveEntityName(task.targetFile)) + 'Update';
      const methodCode = `${methodName}(): void {\n  // TODO: implement update — ${task.description}\n}`;
      return this.astParser.injectIntoClass(task.targetFile, classNode.name, methodCode);
    }

    // fallback: append to end of file
    return context.fullContent.trimEnd() + `\n\n// TODO: update — ${task.description}\n`;
  }

  private applyRefactor(task: Task, context: CodeContext): string {
    if (!context.fullContent) return '';

    // mark existing content for review and append refactor note
    return (
      context.fullContent.trimEnd() +
      `\n\n// REFACTOR NEEDED (Task ${task.id}): ${task.description}\n`
    );
  }

  private handleDelete(task: Task): AgentResult {
    if (!existsSync(task.targetFile)) {
      return {
        success: false,
        agentType: 'worker',
        error: `File not found: ${task.targetFile}`
      };
    }

    unlinkSync(task.targetFile);
    console.log('[WORKER] Deleted file:', task.targetFile);

    return {
      success: true,
      agentType: 'worker',
      output: { filePath: task.targetFile, deleted: true },
      metrics: { filesCreated: 0 }
    };
  }

  private writeToFile(filePath: string, content: string): void {
    const dir = dirname(filePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(filePath, content, 'utf-8');
  }

  private validateScope(task: Task): void {
    if (!task.targetFile) {
      throw new Error('[WORKER] VIOLATION: Cannot proceed without explicit file scope from Planner');
    }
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
