export interface Task {
  id: string;
  type: 'create' | 'update' | 'refactor' | 'delete';
  targetFile: string;
  description: string;
  dependencies?: string[];
  maxLines?: number;
  priority?: 'low' | 'medium' | 'high';
  status?: 'pending' | 'in_progress' | 'done' | 'failed';
  content?: string; // code to write explicitly; worker generates scaffold if absent
}

export interface TechnicalRequirement {
  type: 'function' | 'class' | 'interface' | 'import';
  name: string;
  signature?: string;
  description: string;
}

export interface DetailedPlan {
  task: Task;
  requirements: TechnicalRequirement[];
  similarFiles: Array<{ filePath: string; relevantNodes: string[] }>;
  suggestedStructure: string;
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
  similarPatterns?: Array<{ filePath: string; relevantNodes: string[] }>;
}

export interface EmbeddingRecord {
  id: string;
  filePath: string;
  content: string;
  embedding?: Float32Array; // not populated in search results
  metadata: Record<string, unknown>;
}

export interface AgentResult {
  success: boolean;
  agentType: 'planner' | 'worker' | 'verifier' | 'detailer';
  output?: unknown;
  error?: string;
  metrics?: {
    linesModified?: number;
    filesCreated?: number;
    archDecisions?: string[];
  };
}
