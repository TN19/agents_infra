import { AgentOrchestrator } from './index.js';

const orchestrator = new AgentOrchestrator();
orchestrator.processNext()
  .then(hadTask => process.exit(hadTask ? 0 : 0))
  .catch(err => { console.error(err); process.exit(1); });
