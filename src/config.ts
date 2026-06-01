import { readFileSync, existsSync } from 'fs';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf-8').split('\n')) {
    const eqIdx = line.indexOf('=');
    if (eqIdx > 0) {
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim();
      if (key && !(key in process.env)) process.env[key] = val;
    }
  }
}

export const config = {
  ollama: {
    host: process.env.OLLAMA_HOST ?? 'http://localhost:11434',
    model: process.env.OLLAMA_MODEL ?? 'nomic-embed-text',
  },
  db: {
    path: process.env.DB_PATH ?? './data/embeddings.db',
  },
  tasks: {
    dir: process.env.TASKS_DIR ?? './tasks',
  },
  src: {
    dir: process.env.SRC_DIR ?? './src',
  },
  limits: {
    maxLines: Number(process.env.MAX_LINES ?? 150),
    maxImports: Number(process.env.MAX_IMPORTS ?? 4),
  },
};
