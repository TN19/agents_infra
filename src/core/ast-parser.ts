import { parse } from '@babel/parser';
import traverseImport, { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { readFileSync, writeFileSync } from 'fs';
import type { ASTNode } from '../types/index.js';

const traverse = (traverseImport as any).default || traverseImport;

export class ASTParser {
  parseFile(filePath: string): ASTNode[] {
    const content = readFileSync(filePath, 'utf-8');
    const ast = parse(content, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx']
    });

    const nodes: ASTNode[] = [];
    const self = this;

    // collect top-level imports once — reused per node
    const topLevelImports = self.extractTopLevelImports(ast);

    traverse(ast, {
      FunctionDeclaration(path: NodePath<t.FunctionDeclaration>) {
        nodes.push({
          type: 'function',
          name: path.node.id?.name || 'anonymous',
          filePath,
          startLine: path.node.loc?.start.line || 0,
          endLine: path.node.loc?.end.line || 0,
          signature: self.extractFunctionSignature(path.node),
          dependencies: topLevelImports
        });
      },
      ClassDeclaration(path: NodePath<t.ClassDeclaration>) {
        nodes.push({
          type: 'class',
          name: path.node.id?.name || 'anonymous',
          filePath,
          startLine: path.node.loc?.start.line || 0,
          endLine: path.node.loc?.end.line || 0,
          dependencies: topLevelImports
        });
      }
    });

    return nodes;
  }

  // extract all import sources from the top-level AST (not scoped traversal)
  private extractTopLevelImports(ast: t.File): string[] {
    const imports: string[] = [];
    for (const node of ast.program.body) {
      if (t.isImportDeclaration(node)) {
        imports.push(node.source.value);
      }
    }
    return imports;
  }

  private extractFunctionSignature(node: t.FunctionDeclaration): string {
    const params = node.params.map(p =>
      t.isIdentifier(p) ? p.name : 'param'
    ).join(', ');
    return `${node.id?.name || 'anonymous'}(${params})`;
  }

  extractDependencies(filePath: string): string[] {
    try {
      const content = readFileSync(filePath, 'utf-8');
      const ast = parse(content, {
        sourceType: 'module',
        plugins: ['typescript']
      });
      return this.extractTopLevelImports(ast);
    } catch {
      return [];
    }
  }

  // inject code after a named function or class (returns new file content)
  injectAfterNode(filePath: string, targetName: string, codeToInject: string): string {
    const content = readFileSync(filePath, 'utf-8');
    const ast = parse(content, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx']
    });

    let insertLine = -1;

    traverse(ast, {
      FunctionDeclaration(path: NodePath<t.FunctionDeclaration>) {
        if (path.node.id?.name === targetName) {
          insertLine = path.node.loc?.end.line ?? -1;
        }
      },
      ClassDeclaration(path: NodePath<t.ClassDeclaration>) {
        if (path.node.id?.name === targetName) {
          insertLine = path.node.loc?.end.line ?? -1;
        }
      }
    });

    if (insertLine === -1) return content;

    const lines = content.split('\n');
    lines.splice(insertLine, 0, '', codeToInject);
    return lines.join('\n');
  }

  // inject a method into an existing class body (returns new file content)
  injectIntoClass(filePath: string, className: string, methodCode: string): string {
    const content = readFileSync(filePath, 'utf-8');
    const ast = parse(content, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx']
    });

    let insertLine = -1;

    traverse(ast, {
      ClassDeclaration(path: NodePath<t.ClassDeclaration>) {
        if (path.node.id?.name === className) {
          const body = path.node.body.body;
          if (body.length > 0) {
            insertLine = body[body.length - 1].loc?.end.line ?? -1;
          } else {
            insertLine = path.node.body.loc?.start.line ?? -1;
          }
        }
      }
    });

    if (insertLine === -1) return content;

    const lines = content.split('\n');
    const indented = methodCode.split('\n').map(l => `  ${l}`).join('\n');
    lines.splice(insertLine, 0, '', indented);
    return lines.join('\n');
  }

  // write modified content back to disk
  applyAndWrite(filePath: string, newContent: string): void {
    writeFileSync(filePath, newContent, 'utf-8');
  }
}
