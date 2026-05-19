#!/usr/bin/env tsx
import { readdirSync, statSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { ASTParser } from '../core/ast-parser.js';

interface IndexStats {
  filesProcessed: number;
  filesSkipped: number;
  functionsIndexed: number;
  classesIndexed: number;
  totalEmbeddings: number;
  orphansRemoved: number;
  errorFiles: string[];
}

class CodebaseIndexer {
  private ollama: OllamaClient;
  private vectorDB: VectorDB;
  private astParser: ASTParser;
  private stats: IndexStats = {
    filesProcessed: 0,
    filesSkipped: 0,
    functionsIndexed: 0,
    classesIndexed: 0,
    totalEmbeddings: 0,
    orphansRemoved: 0,
    errorFiles: []
  };

  constructor() {
    this.ollama = new OllamaClient();
    this.vectorDB = new VectorDB();
    this.astParser = new ASTParser();
  }

  private contentHash(content: string): string {
    return createHash('sha256').update(content).digest('hex').substring(0, 16);
  }

  private async indexFile(filePath: string): Promise<void> {
    const content = readFileSync(filePath, 'utf-8');
    const hash = this.contentHash(content);

    if (!this.vectorDB.hasChanged(filePath, hash)) {
      this.stats.filesSkipped++;
      return;
    }

    console.log(`[INDEX] Processing: ${filePath}`);

    try {
      const nodes = this.astParser.parseFile(filePath);

      if (nodes.length === 0) {
        // index the whole file as a single unit when no AST nodes found
        const embedding = await this.ollama.embed(content.substring(0, 2000));
        const id = createHash('sha256').update(filePath).digest('hex').substring(0, 16);
        this.vectorDB.insert({ id, filePath, content, embedding, metadata: { type: 'file' } });
        this.stats.totalEmbeddings++;
      } else {
        for (const node of nodes) {
          const nodeContent = `${node.type}: ${node.name}\n${node.signature ?? ''}`;
          const embedding = await this.ollama.embed(nodeContent);

          const id = createHash('sha256')
            .update(`${filePath}:${node.name}`)
            .digest('hex')
            .substring(0, 16);

          this.vectorDB.insert({
            id,
            filePath,
            content: nodeContent,
            embedding,
            metadata: {
              type: node.type,
              name: node.name,
              dependencies: node.dependencies,
              contentHash: hash
            }
          });

          if (node.type === 'function') this.stats.functionsIndexed++;
          if (node.type === 'class') this.stats.classesIndexed++;
          this.stats.totalEmbeddings++;
        }
      }

      this.stats.filesProcessed++;
    } catch (error) {
      console.error(`[INDEX] Failed: ${filePath}:`, error);
      this.stats.errorFiles.push(filePath);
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
    console.log('=== CODEBASE INDEXING ===\n');

    const ollamaHealth = await this.ollama.health();
    if (!ollamaHealth) {
      throw new Error('Ollama not running. Start with: ollama serve');
    }
    console.log('[OK] Ollama service\n');

    const srcDir = join(process.cwd(), 'src');
    const files = this.getAllTypeScriptFiles(srcDir);
    const relativePaths = files.map(f => relative(process.cwd(), f));

    console.log(`Found ${files.length} TypeScript files\n`);

    for (let i = 0; i < files.length; i++) {
      await this.indexFile(relativePaths[i]);
    }

    // remove embeddings for deleted/moved files
    const orphans = this.vectorDB.cleanup(relativePaths);
    this.stats.orphansRemoved = orphans;
    if (orphans > 0) {
      console.log(`\n[CLEANUP] Removed ${orphans} orphaned embedding(s)`);
    }

    console.log('\n=== INDEXING COMPLETE ===\n');
    console.log(`  Files processed:    ${this.stats.filesProcessed}`);
    console.log(`  Files skipped:      ${this.stats.filesSkipped} (unchanged)`);
    console.log(`  Functions indexed:  ${this.stats.functionsIndexed}`);
    console.log(`  Classes indexed:    ${this.stats.classesIndexed}`);
    console.log(`  Total embeddings:   ${this.stats.totalEmbeddings}`);
    console.log(`  Orphans removed:    ${this.stats.orphansRemoved}`);

    if (this.stats.errorFiles.length > 0) {
      console.log('\nFailed files:');
      for (const f of this.stats.errorFiles) console.log(`  - ${f}`);
    }

    console.log('\nDB: data/embeddings.db');
    this.vectorDB.close();
  }
}

// cross-platform main-module check (works on Windows and Unix)
function isMain(): boolean {
  try {
    const modulePath = fileURLToPath(import.meta.url);
    return resolve(process.argv[1]) === resolve(modulePath);
  } catch {
    return false;
  }
}

if (isMain()) {
  const indexer = new CodebaseIndexer();
  indexer.run().catch(error => {
    console.error('Indexing failed:', error);
    process.exit(1);
  });
}

export { CodebaseIndexer };
