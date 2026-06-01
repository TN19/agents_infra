import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import { contentHash } from '../utils/index.js';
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
        content_hash TEXT,
        metadata TEXT,
        embedding BLOB
      );
      CREATE INDEX IF NOT EXISTS idx_file_path ON code_embeddings(file_path);
    `);

    try {
      this.db.exec('ALTER TABLE code_embeddings ADD COLUMN content_hash TEXT');
    } catch {
      // column already exists
    }
  }

  hasChanged(filePath: string, currentHash: string): boolean {
    const row = this.db
      .prepare('SELECT content_hash FROM code_embeddings WHERE file_path = ? LIMIT 1')
      .get(filePath) as { content_hash: string | null } | undefined;
    return !row || row.content_hash !== currentHash;
  }

  insert(record: EmbeddingRecord): void {
    const embeddingBlob = record.embedding ? Buffer.from(record.embedding.buffer) : null;
    this.db.prepare(`
      INSERT OR REPLACE INTO code_embeddings (id, file_path, content, content_hash, metadata, embedding)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      record.id,
      record.filePath,
      record.content,
      contentHash(record.content),
      JSON.stringify(record.metadata),
      embeddingBlob
    );
  }

  search(queryEmbedding: Float32Array, limit = 5): EmbeddingRecord[] {
    const queryBlob = Buffer.from(queryEmbedding.buffer);
    const results = this.db.prepare(`
      SELECT id, file_path, content, metadata,
        vec_distance_cosine(embedding, ?) as distance
      FROM code_embeddings
      WHERE embedding IS NOT NULL
      ORDER BY distance ASC
      LIMIT ?
    `).all(queryBlob, limit) as Array<{
      id: string; file_path: string; content: string; metadata: string; distance: number;
    }>;

    return results.map(row => ({
      id: row.id,
      filePath: row.file_path,
      content: row.content,
      metadata: { ...JSON.parse(row.metadata), distance: row.distance }
    }));
  }

  listFilePaths(): string[] {
    return (this.db.prepare('SELECT DISTINCT file_path FROM code_embeddings').all() as Array<{ file_path: string }>)
      .map(r => r.file_path);
  }

  deleteByFilePath(filePath: string): number {
    return this.db.prepare('DELETE FROM code_embeddings WHERE file_path = ?').run(filePath).changes;
  }

  cleanup(existingFilePaths: string[]): number {
    const existingSet = new Set(existingFilePaths);
    const orphans = this.listFilePaths().filter(p => !existingSet.has(p));
    const stmt = this.db.prepare('DELETE FROM code_embeddings WHERE file_path = ?');
    for (const orphan of orphans) stmt.run(orphan);
    return orphans.length;
  }

  close(): void {
    this.db.close();
  }
}
