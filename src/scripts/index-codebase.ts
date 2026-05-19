#!/usr/bin/env tsx
/**
 * Automatic Codebase Indexing Script
 *
 * Scans src/ directory, generates embeddings via Ollama,
 * and stores in SQLite vector database.
 *
 * Usage: npm run index-codebase
 */

import { readdirSync, statSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import { createHash } from 'crypto';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { ASTParser } from '../core/ast-parser.js';

interface IndexStats {
  filesProcessed: number;
  functionsIndexed: number;
  classesIndexed: number;
  totalEmbeddings: number;
  skippedFiles: string[];
}

class CodebaseIndexer {
  private ollama: OllamaClient;
  private vectorDB: VectorDB;
  private astParser: ASTParser;
  private stats: IndexStats = {
    filesProcessed: 0,
    functionsIndexed: 0,
    classesIndexed: 0,
    totalEmbeddings: 0,
    skippedFiles: []
  };

  constructor() {
    this.ollama = new OllamaClient();
    this.vectorDB = new VectorDB();
    this.astParser = new ASTParser();
  }

  private async indexFile(filePath: string): Promise<void> {
    console.log(`[INDEX] Processing: ${filePath}`);

    try {
      const nodes = this.astParser.parseFile(filePath);

      for (const node of nodes) {
        const content = `${node.type}: ${node.name}\n${node.signature || ''}`;
        const embedding = await this.ollama.embed(content);

        const id = createHash('sha256')
          .update(`${filePath}:${node.name}`)
          .digest('hex')
          .substring(0, 16);

        this.vectorDB.insert({
          id,
          filePath,
          content,
          embedding,
          metadata: {
            type: node.type,
            name: node.name,
            dependencies: node.dependencies
          }
        });

        if (node.type === 'function') this.stats.functionsIndexed++;
        if (node.type === 'class') this.stats.classesIndexed++;
        this.stats.totalEmbeddings++;
      }

      this.stats.filesProcessed++;
    } catch (error) {
      console.error(`[INDEX] Failed to index ${filePath}:`, error);
      this.stats.skippedFiles.push(filePath);
    }
  }

  private getAllTypeScriptFiles(dir: string, fileList: string[] = []): string[] {
    const files = readdirSync(dir);

    for (const file of files) {
      const filePath = join(dir, file);
      const stat = statSync(filePath);

      if (stat.isDirectory()) {
        if (!file.startsWith('.') && file !== 'node_modules' && file !== 'dist') {
          this.getAllTypeScriptFiles(filePath, fileList);
        }
      } else if (file.endsWith('.ts') && !file.endsWith('.d.ts')) {
        fileList.push(filePath);
      }
    }

    return fileList;
  }

  async run(): Promise<void> {
    console.log('╔═══════════════════════════════════════════════════════════╗');
    console.log('║         AUTOMATIC CODEBASE INDEXING                       ║');
    console.log('╚═══════════════════════════════════════════════════════════╝');
    console.log('');

    // Health check
    const ollamaHealth = await this.ollama.health();
    if (!ollamaHealth) {
      throw new Error('❌ Ollama service not running. Start with: ollama serve');
    }
    console.log('✅ Ollama service: OK');
    console.log('');

    // Scan files
    const srcDir = join(process.cwd(), 'src');
    const files = this.getAllTypeScriptFiles(srcDir);
    console.log(`📁 Found ${files.length} TypeScript files in src/`);
    console.log('');

    // Index each file
    for (const file of files) {
      const relativePath = relative(process.cwd(), file);
      await this.indexFile(relativePath);
    }

    // Print stats
    console.log('');
    console.log('╔═══════════════════════════════════════════════════════════╗');
    console.log('║                    INDEXING COMPLETE                      ║');
    console.log('╚═══════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('Statistics:');
    console.log(`  Files processed:    ${this.stats.filesProcessed}`);
    console.log(`  Functions indexed:  ${this.stats.functionsIndexed}`);
    console.log(`  Classes indexed:    ${this.stats.classesIndexed}`);
    console.log(`  Total embeddings:   ${this.stats.totalEmbeddings}`);

    if (this.stats.skippedFiles.length > 0) {
      console.log('');
      console.log('⚠️  Skipped files:');
      this.stats.skippedFiles.forEach(file => console.log(`     - ${file}`));
    }

    console.log('');
    console.log('📊 Database location: data/embeddings.db');

    this.vectorDB.close();
  }
}

// Execute if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const indexer = new CodebaseIndexer();
  indexer.run().catch(error => {
    console.error('❌ Indexing failed:', error);
    process.exit(1);
  });
}

export { CodebaseIndexer };
