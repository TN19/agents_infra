export interface Task {
  id: string;
  type: 'create' | 'update' | 'refactor' | 'delete';
  targetFile: string;
  description: string;
  dependencies?: string[];
  maxLines?: number;
}

export interface ASTNode {
  type: string;
  name: string;
  filePath: string;
  startLine: number;
  endLine: number;
  signature?: string;
  dependencies: string[];
}

export interface CodeContext {
  targetFile: string;
  fullContent: string;
  dependencies: Array<{
    filePath: string;
    signatures: string[];
  }>;
}

export interface EmbeddingRecord {
  id: string;
  filePath: string;
  content: string;
  embedding: Float32Array;
  metadata: Record<string, unknown>;
}

export interface AgentResult {
  success: boolean;
  agentType: 'planner' | 'worker' | 'verifier';
  output?: unknown;
  error?: string;
  metrics?: {
    linesModified?: number;
    filesCreated?: number;
    archDecisions?: string[];
  };
}
