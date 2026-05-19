import { execSync } from 'child_process';
import { readFileSync } from 'fs';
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

    try {
      const lintCheck = this.runLinter(task.targetFile);
      const lineLimitCheck = this.checkLineLimit(task.targetFile);
      await this.refreshEmbeddings(task.targetFile);

      if (!lintCheck.success || !lineLimitCheck.success) {
        return {
          success: false,
          agentType: 'verifier',
          error: `Verification failed: ${lintCheck.error || lineLimitCheck.error}`
        };
      }

      return {
        success: true,
        agentType: 'verifier',
        output: { lintCheck, lineLimitCheck, embeddingsRefreshed: true }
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
      execSync(`npx eslint ${filePath}`, { stdio: 'pipe' });
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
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

  private async refreshEmbeddings(filePath: string): Promise<void> {
    const content = readFileSync(filePath, 'utf-8');
    const embedding = await this.ollama.embed(content);

    const record: EmbeddingRecord = {
      id: filePath,
      filePath,
      content,
      embedding,
      metadata: { updatedAt: new Date().toISOString() }
    };

    this.vectorDb.insert(record);
  }
}
