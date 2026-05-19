import { parse } from '@babel/parser';
import traverseImport, { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { readFileSync } from 'fs';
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

    traverse(ast, {
      FunctionDeclaration(path: NodePath<t.FunctionDeclaration>) {
        nodes.push({
          type: 'function',
          name: path.node.id?.name || 'anonymous',
          filePath,
          startLine: path.node.loc?.start.line || 0,
          endLine: path.node.loc?.end.line || 0,
          signature: self.extractFunctionSignature(path.node),
          dependencies: self.extractImports(path)
        });
      },
      ClassDeclaration(path: NodePath<t.ClassDeclaration>) {
        nodes.push({
          type: 'class',
          name: path.node.id?.name || 'anonymous',
          filePath,
          startLine: path.node.loc?.start.line || 0,
          endLine: path.node.loc?.end.line || 0,
          dependencies: self.extractImports(path)
        });
      }
    });

    return nodes;
  }

  private extractFunctionSignature(node: t.FunctionDeclaration): string {
    const params = node.params.map(p =>
      t.isIdentifier(p) ? p.name : 'param'
    ).join(', ');
    return `${node.id?.name || 'anonymous'}(${params})`;
  }

  private extractImports(path: NodePath): string[] {
    const imports: string[] = [];
    path.scope.traverse(path.node, {
      ImportDeclaration(importPath: NodePath<t.ImportDeclaration>) {
        imports.push(importPath.node.source.value);
      }
    });
    return imports;
  }

  extractDependencies(filePath: string): string[] {
    const content = readFileSync(filePath, 'utf-8');
    const ast = parse(content, {
      sourceType: 'module',
      plugins: ['typescript']
    });

    const deps: string[] = [];

    traverse(ast, {
      ImportDeclaration(path: NodePath<t.ImportDeclaration>) {
        deps.push(path.node.source.value);
      }
    });

    return deps;
  }
}
