import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import type { EmbeddingRecord } from '../types/index.js';

export class VectorDB {
  private db: Database.Database;

  constructor(dbPath = './data/embeddings.db') {
    this.db = new Database(dbPath);
    sqliteVec.load(this.db);
    this.initialize();
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS code_embeddings (
        id TEXT PRIMARY KEY,
        file_path TEXT NOT NULL,
        content TEXT NOT NULL,
        metadata TEXT,
        embedding BLOB
      );

      CREATE INDEX IF NOT EXISTS idx_file_path ON code_embeddings(file_path);
    `);
  }

  insert(record: EmbeddingRecord): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO code_embeddings (id, file_path, content, metadata, embedding)
      VALUES (?, ?, ?, ?, ?)
    `);

    const embeddingBlob = Buffer.from(record.embedding.buffer);

    stmt.run(
      record.id,
      record.filePath,
      record.content,
      JSON.stringify(record.metadata),
      embeddingBlob
    );
  }

  search(queryEmbedding: Float32Array, limit = 5): EmbeddingRecord[] {
    const queryBlob = Buffer.from(queryEmbedding.buffer);

    const stmt = this.db.prepare(`
      SELECT
        id,
        file_path,
        content,
        metadata,
        vec_distance_cosine(embedding, ?) as distance
      FROM code_embeddings
      WHERE embedding IS NOT NULL
      ORDER BY distance ASC
      LIMIT ?
    `);

    const results = stmt.all(queryBlob, limit) as Array<{
      id: string;
      file_path: string;
      content: string;
      metadata: string;
      distance: number;
    }>;

    return results.map(row => ({
      id: row.id,
      filePath: row.file_path,
      content: row.content,
      embedding: queryEmbedding,
      metadata: JSON.parse(row.metadata)
    }));
  }

  close(): void {
    this.db.close();
  }
}
