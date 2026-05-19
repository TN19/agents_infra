#!/usr/bin/env tsx
/**
 * Interactive Vector Search Tool
 *
 * Search indexed code using natural language queries.
 *
 * Usage: npm run search "find authentication functions"
 */

import { OllamaClient } from '../core/ollama-client.js';
import { VectorDB } from '../core/vector-db.js';

async function searchCode(query: string, limit = 10): Promise<void> {
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║              SEMANTIC CODE SEARCH                         ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Query: "${query}"`);
  console.log('');

  const ollama = new OllamaClient();
  const vectorDB = new VectorDB();

  // Health check
  const healthy = await ollama.health();
  if (!healthy) {
    console.error('❌ Ollama service not running. Start with: ollama serve');
    process.exit(1);
  }

  // Generate embedding for query
  console.log('🔍 Generating query embedding...');
  const queryEmbedding = await ollama.embed(query);

  // Search
  console.log('🔎 Searching vector database...');
  const results = vectorDB.search(queryEmbedding, limit);

  if (results.length === 0) {
    console.log('');
    console.log('⚠️  No results found');
    console.log('');
    console.log('Tip: Run "npm run index-codebase" first to index your code');
    vectorDB.close();
    return;
  }

  console.log('');
  console.log(`📊 Found ${results.length} matches:`);
  console.log('');

  results.forEach((result, index) => {
    const metadata = result.metadata as any;
    console.log(`${index + 1}. ${metadata.type}: ${metadata.name}`);
    console.log(`   File: ${result.filePath}`);
    if (metadata.dependencies && metadata.dependencies.length > 0) {
      console.log(`   Dependencies: ${metadata.dependencies.join(', ')}`);
    }
    console.log('');
  });

  vectorDB.close();
}

// Execute
const query = process.argv[2];

if (!query) {
  console.error('Usage: npm run search "your query here"');
  process.exit(1);
}

searchCode(query).catch(error => {
  console.error('❌ Search failed:', error);
  process.exit(1);
});
