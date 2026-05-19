import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import { createHash } from 'crypto';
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

    // migration: add content_hash to existing tables
    try {
      this.db.exec('ALTER TABLE code_embeddings ADD COLUMN content_hash TEXT');
    } catch {
      // column already exists
    }
  }

  static contentHash(content: string): string {
    return createHash('sha256').update(content).digest('hex').substring(0, 16);
  }

  hasChanged(filePath: string, currentHash: string): boolean {
    const row = this.db
      .prepare('SELECT content_hash FROM code_embeddings WHERE file_path = ? LIMIT 1')
      .get(filePath) as { content_hash: string | null } | undefined;

    if (!row) return true;
    return row.content_hash !== currentHash;
  }

  insert(record: EmbeddingRecord): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO code_embeddings (id, file_path, content, content_hash, metadata, embedding)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const embeddingBlob = record.embedding ? Buffer.from(record.embedding.buffer) : null;
    const contentHash = VectorDB.contentHash(record.content);

    stmt.run(
      record.id,
      record.filePath,
      record.content,
      contentHash,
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
      // embedding not returned — callers don't need stored vectors, only location/content
      metadata: { ...JSON.parse(row.metadata), distance: row.distance }
    }));
  }

  listFilePaths(): string[] {
    const rows = this.db
      .prepare('SELECT DISTINCT file_path FROM code_embeddings')
      .all() as Array<{ file_path: string }>;
    return rows.map(r => r.file_path);
  }

  deleteByFilePath(filePath: string): number {
    const result = this.db
      .prepare('DELETE FROM code_embeddings WHERE file_path = ?')
      .run(filePath);
    return result.changes;
  }

  cleanup(existingFilePaths: string[]): number {
    const stored = this.listFilePaths();
    const existingSet = new Set(existingFilePaths);
    const orphans = stored.filter(p => !existingSet.has(p));

    const stmt = this.db.prepare('DELETE FROM code_embeddings WHERE file_path = ?');
    for (const orphan of orphans) {
      stmt.run(orphan);
    }

    return orphans.length;
  }

  close(): void {
    this.db.close();
  }
}
