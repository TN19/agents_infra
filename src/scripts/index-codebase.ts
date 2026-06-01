#!/usr/bin/env tsx
import { readdirSync, statSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { ASTParser } from '../core/ast-parser.js';
import { contentHash } from '../utils/index.js';
import { config } from '../config.js';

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
  private ollama = new OllamaClient();
  private vectorDB = new VectorDB(config.db.path);
  private astParser = new ASTParser();
  private stats: IndexStats = {
    filesProcessed: 0, filesSkipped: 0, functionsIndexed: 0,
    classesIndexed: 0, totalEmbeddings: 0, orphansRemoved: 0, errorFiles: []
  };

  private async indexFile(filePath: string): Promise<void> {
    const content = readFileSync(filePath, 'utf-8');
    const hash = contentHash(content);

    if (!this.vectorDB.hasChanged(filePath, hash)) {
      this.stats.filesSkipped++;
      return;
    }

    console.log(`[INDEX] Processing: ${filePath}`);

    try {
      const nodes = this.astParser.parseFile(filePath);

      if (nodes.length === 0) {
        const embedding = await this.ollama.embed(content.substring(0, 2000));
        const id = createHash('sha256').update(filePath).digest('hex').substring(0, 16);
        this.vectorDB.insert({ id, filePath, content, embedding, metadata: { type: 'file' } });
        this.stats.totalEmbeddings++;
      } else {
        for (const node of nodes) {
          const nodeContent = `${node.type}: ${node.name}\n${node.signature ?? ''}`;
          const embedding = await this.ollama.embed(nodeContent);
          const id = createHash('sha256').update(`${filePath}:${node.name}`).digest('hex').substring(0, 16);

          this.vectorDB.insert({
            id, filePath, content: nodeContent, embedding,
            metadata: { type: node.type, name: node.name, dependencies: node.dependencies, contentHash: hash }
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

  private getTypeScriptFiles(dir: string, list: string[] = []): string[] {
    for (const file of readdirSync(dir)) {
      const filePath = join(dir, file);
      if (statSync(filePath).isDirectory()) {
        if (!file.startsWith('.') && file !== 'node_modules' && file !== 'dist') {
          this.getTypeScriptFiles(filePath, list);
        }
      } else if (file.endsWith('.ts') && !file.endsWith('.d.ts')) {
        list.push(filePath);
      }
    }
    return list;
  }

  async run(): Promise<void> {
    console.log('=== CODEBASE INDEXING ===\n');

    if (!(await this.ollama.health())) {
      throw new Error('Ollama not running. Start with: ollama serve');
    }
    console.log('[OK] Ollama\n');

    const srcDir = join(process.cwd(), config.src.dir);
    const files = this.getTypeScriptFiles(srcDir);
    const relativePaths = files.map(f => relative(process.cwd(), f));

    console.log(`Found ${files.length} TypeScript files\n`);
    for (const path of relativePaths) await this.indexFile(path);

    const orphans = this.vectorDB.cleanup(relativePaths);
    this.stats.orphansRemoved = orphans;
    if (orphans > 0) console.log(`\n[CLEANUP] Removed ${orphans} orphaned embedding(s)`);

    console.log('\n=== INDEXING COMPLETE ===');
    console.log(`  Files processed:   ${this.stats.filesProcessed}`);
    console.log(`  Files skipped:     ${this.stats.filesSkipped} (unchanged)`);
    console.log(`  Functions indexed: ${this.stats.functionsIndexed}`);
    console.log(`  Classes indexed:   ${this.stats.classesIndexed}`);
    console.log(`  Total embeddings:  ${this.stats.totalEmbeddings}`);
    console.log(`  Orphans removed:   ${this.stats.orphansRemoved}`);
    if (this.stats.errorFiles.length > 0) {
      console.log('\nFailed:');
      for (const f of this.stats.errorFiles) console.log(`  - ${f}`);
    }

    this.vectorDB.close();
  }
}

function isMain(): boolean {
  try {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
  } catch { return false; }
}

if (isMain()) {
  new CodebaseIndexer().run().catch(err => { console.error(err); process.exit(1); });
}

export { CodebaseIndexer };
