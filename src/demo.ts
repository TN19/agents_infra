import { AgentOrchestrator } from './index.js';
import type { Task } from './types/index.js';

const exampleTask: Task = {
  id: 'demo-001',
  type: 'create',
  targetFile: './src/example.ts',
  description: 'Create a simple calculator module',
  maxLines: 150
};

const orchestrator = new AgentOrchestrator();

orchestrator.executeTask(exampleTask).catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
