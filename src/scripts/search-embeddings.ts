#!/usr/bin/env tsx
import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';
import { config } from '../config.js';

async function searchCode(query: string, limit = 10): Promise<void> {
  const ollama = new OllamaClient();
  const vectorDB = new VectorDB(config.db.path);

  if (!(await ollama.health())) {
    console.error('Ollama not running. Start with: ollama serve');
    process.exit(1);
  }

  const results = vectorDB.search(await ollama.embed(query), limit);

  if (results.length === 0) {
    console.log('No results. Run "npm run index" first to index your code.');
    vectorDB.close();
    return;
  }

  console.log(`\nQuery: "${query}" — ${results.length} matches:\n`);

  results.forEach((result, i) => {
    const meta = result.metadata as any;
    const deps = meta.dependencies?.length ? `  deps: ${meta.dependencies.join(', ')}` : '';
    console.log(`${i + 1}. [${meta.type}] ${meta.name}`);
    console.log(`   ${result.filePath}${deps ? '\n' + deps : ''}`);
  });

  vectorDB.close();
}

const query = process.argv[2];
if (!query) {
  console.error('Usage: npm run search "your query"');
  process.exit(1);
}

searchCode(query).catch(err => { console.error('Search failed:', err); process.exit(1); });
