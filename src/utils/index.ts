import { createHash } from 'crypto';
import type { EmbeddingRecord } from '../types/index.js';

export function contentHash(content: string): string {
  return createHash('sha256').update(content).digest('hex').substring(0, 16);
}

export function deriveEntityName(filePath: string): string {
  const base = filePath.split('/').pop()?.replace(/\.ts$/, '') ?? 'Module';
  return base.split(/[-_]/).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('');
}

export function toCamelCase(pascal: string): string {
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

export function summarizeRecords(
  records: EmbeddingRecord[]
): Array<{ filePath: string; relevantNodes: string[] }> {
  const map = new Map<string, string[]>();
  for (const r of records) {
    const meta = r.metadata as any;
    const nodes = map.get(r.filePath) ?? [];
    if (meta.name) nodes.push(meta.type ? `${meta.type}: ${meta.name}` : meta.name);
    map.set(r.filePath, nodes);
  }
  return Array.from(map.entries()).map(([filePath, relevantNodes]) => ({ filePath, relevantNodes }));
}
