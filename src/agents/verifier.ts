import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import type { Task, AgentResult, EmbeddingRecord } from '../types/index.js';

export class VerifierAgent {
  private ollama: OllamaClient;
  private vectorDb: VectorDB;

  constructor() {
    this.ollama = new OllamaClient();
    this.vectorDb = new VectorDB();
  }

  async verify(task: Task, workerResult: AgentResult): Promise<AgentResult> {
    console.log('[VERIFIER] Starting verification:', task.id);

    // delete tasks only need DB cleanup, no file checks
    if (task.type === 'delete') {
      this.vectorDb.deleteByFilePath(task.targetFile);
      return { success: true, agentType: 'verifier', output: { deleted: true } };
    }

    try {
      const lintCheck = this.runLinter(task.targetFile);
      const lineLimitCheck = this.checkLineLimit(task.targetFile);
      const testCheck = this.runTests(task.targetFile);

      if (!lintCheck.success || !lineLimitCheck.success || !testCheck.success) {
        return {
          success: false,
          agentType: 'verifier',
          error: [lintCheck.error, lineLimitCheck.error, testCheck.error]
            .filter(Boolean)
            .join(' | ')
        };
      }

      // tests pass → safe to update embeddings
      await this.refreshEmbeddings(task.targetFile);

      return {
        success: true,
        agentType: 'verifier',
        output: { lintCheck, lineLimitCheck, testCheck, embeddingsRefreshed: true }
      };
    } catch (error) {
      return {
        success: false,
        agentType: 'verifier',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private runLinter(filePath: string): { success: boolean; error?: string } {
    try {
      execSync(`npx eslint "${filePath}"`, { stdio: 'pipe' });
      return { success: true };
    } catch (error: any) {
      return { success: false, error: `Lint: ${error.message}` };
    }
  }

  private checkLineLimit(filePath: string): { success: boolean; error?: string } {
    const content = readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').filter(l => l.trim() && !l.trim().startsWith('//')).length;

    if (lines > 150) {
      return { success: false, error: `Line limit exceeded: ${lines}/150` };
    }

    return { success: true };
  }

  private runTests(filePath: string): { success: boolean; error?: string } {
    const testFile = this.findTestFile(filePath);

    if (!testFile) {
      console.warn('[VERIFIER] No test file found for', filePath, '— skipping test run');
      return { success: true };
    }

    try {
      execSync(`node --import tsx/esm "${testFile}"`, { stdio: 'pipe' });
      return { success: true };
    } catch (error: any) {
      return { success: false, error: `Tests failed: ${error.message}` };
    }
  }

  private findTestFile(filePath: string): string | null {
    const base = filePath.replace(/\.ts$/, '');
    const candidates = [
      `${base}.test.ts`,
      `${base}.spec.ts`,
      join(dirname(filePath), '__tests__', filePath.split('/').pop()!.replace(/\.ts$/, '.test.ts'))
    ];

    for (const candidate of candidates) {
      if (existsSync(candidate)) return candidate;
    }

    return null;
  }

  private async refreshEmbeddings(filePath: string): Promise<void> {
    const content = readFileSync(filePath, 'utf-8');
    const currentHash = VectorDB.contentHash(content);

    if (!this.vectorDb.hasChanged(filePath, currentHash)) {
      console.log('[VERIFIER] Embeddings up-to-date, skipping regeneration for', filePath);
      return;
    }

    const embedding = await this.ollama.embed(content);

    const record: EmbeddingRecord = {
      id: filePath,
      filePath,
      content,
      embedding,
      metadata: { updatedAt: new Date().toISOString() }
    };

    this.vectorDb.insert(record);
    console.log('[VERIFIER] Embeddings refreshed for', filePath);
  }
}
