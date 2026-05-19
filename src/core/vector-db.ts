import Database from 'better-sqlite3';
import * as vss from 'sqlite-vss';
import type { EmbeddingRecord } from '../types/index.js';

export class VectorDB {
  private db: Database.Database;

  constructor(dbPath = './data/embeddings.db') {
    this.db = new Database(dbPath);
    vss.load(this.db);
    this.initialize();
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS code_embeddings (
        id TEXT PRIMARY KEY,
        file_path TEXT NOT NULL,
        content TEXT NOT NULL,
        metadata TEXT
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS vss_embeddings USING vss0(
        embedding(768)
      );
    `);
  }

  insert(record: EmbeddingRecord): void {
    const insertData = this.db.prepare(`
      INSERT OR REPLACE INTO code_embeddings (id, file_path, content, metadata)
      VALUES (?, ?, ?, ?)
    `);

    insertData.run(
      record.id,
      record.filePath,
      record.content,
      JSON.stringify(record.metadata)
    );

    const insertVSS = this.db.prepare(`
      INSERT OR REPLACE INTO vss_embeddings (rowid, embedding)
      VALUES ((SELECT rowid FROM code_embeddings WHERE id = ?), ?)
    `);

    insertVSS.run(record.id, Buffer.from(record.embedding.buffer));
  }

  search(queryEmbedding: Float32Array, limit = 5): EmbeddingRecord[] {
    const stmt = this.db.prepare(`
      SELECT ce.id, ce.file_path, ce.content, ce.metadata
      FROM code_embeddings ce
      INNER JOIN vss_embeddings ve ON ce.rowid = ve.rowid
      WHERE vss_search(ve.embedding, ?)
      ORDER BY vss_distance(ve.embedding, ?)
      LIMIT ?
    `);

    const buffer = Buffer.from(queryEmbedding.buffer);
    const results = stmt.all(buffer, buffer, limit) as Array<{
      id: string;
      file_path: string;
      content: string;
      metadata: string;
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
