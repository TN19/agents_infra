import {
  readdirSync, readFileSync, renameSync,
  writeFileSync, unlinkSync, existsSync, statSync, appendFileSync
} from 'fs';
import { join } from 'path';
import type { Task } from '../types/index.js';

export type TaskStatus = 'pending' | 'in_progress' | 'failed';

export interface TaskFile {
  task: Task;
  filePath: string;
}

export interface HistoryEntry {
  id: string;
  type: Task['type'];
  targetFile: string;
  description: string;
  completedAt: string;
  commit?: string;
}

// Naming convention for task files:
//   task-{NNN}-{slug}.json
//   e.g. task-001-create-auth-service.json
//        task-002-update-planner-cache.json
//
// Files in pending/ are sorted alphabetically, so the NNN prefix
// controls execution order. Use zero-padded numbers to ensure
// correct ordering (001, 002, ..., 099, 100).

export class TaskQueue {
  private readonly root: string;

  constructor(root = './tasks') {
    this.root = root;
  }

  // returns the next task in pending/, sorted by filename
  next(): TaskFile | null {
    const pendingDir = join(this.root, 'pending');
    if (!existsSync(pendingDir)) return null;

    const files = readdirSync(pendingDir)
      .filter(f => f.endsWith('.json') && f !== '.gitkeep')
      .sort();

    if (files.length === 0) return null;

    const filePath = join(pendingDir, files[0]);
    const task = JSON.parse(readFileSync(filePath, 'utf-8')) as Task;

    return { task, filePath };
  }

  // list all tasks in a given status folder
  list(status: TaskStatus): Task[] {
    const dir = join(this.root, status);
    if (!existsSync(dir)) return [];

    return readdirSync(dir)
      .filter(f => f.endsWith('.json') && f !== '.gitkeep')
      .sort()
      .map(f => JSON.parse(readFileSync(join(dir, f), 'utf-8')) as Task);
  }

  // pending → in_progress
  markInProgress(taskFile: TaskFile): TaskFile {
    const dest = join(this.root, 'in_progress', this.filename(taskFile.filePath));
    renameSync(taskFile.filePath, dest);
    return { task: taskFile.task, filePath: dest };
  }

  // in_progress → deleted; appends one line to tasks/history.jsonl
  // The git log already holds the full record — no need to keep the file.
  markDone(taskFile: TaskFile, commit?: string): void {
    const entry: HistoryEntry = {
      id: taskFile.task.id,
      type: taskFile.task.type,
      targetFile: taskFile.task.targetFile,
      description: taskFile.task.description,
      completedAt: new Date().toISOString(),
      ...(commit ? { commit } : {})
    };

    const historyPath = join(this.root, 'history.jsonl');
    appendFileSync(historyPath, JSON.stringify(entry) + '\n', 'utf-8');

    unlinkSync(taskFile.filePath);
  }

  // in_progress → failed (kept locally for manual retry or review)
  markFailed(taskFile: TaskFile, reason: string): void {
    const updated = {
      ...taskFile.task,
      status: 'failed' as const,
      failedAt: new Date().toISOString(),
      failureReason: reason
    };
    const dest = join(this.root, 'failed', this.filename(taskFile.filePath));
    writeFileSync(dest, JSON.stringify(updated, null, 2), 'utf-8');
    unlinkSync(taskFile.filePath);
  }

  // move a failed task back to pending for retry
  retry(taskId: string): boolean {
    const failedDir = join(this.root, 'failed');
    if (!existsSync(failedDir)) return false;

    const file = readdirSync(failedDir).find(f => f.includes(taskId));
    if (!file) return false;

    const src = join(failedDir, file);
    const raw = JSON.parse(readFileSync(src, 'utf-8')) as Task & Record<string, unknown>;
    const { failedAt: _fa, failureReason: _fr, ...cleaned } = raw as any;
    cleaned.status = 'pending';

    const dest = join(this.root, 'pending', file);
    writeFileSync(dest, JSON.stringify(cleaned, null, 2), 'utf-8');
    unlinkSync(src);

    return true;
  }

  // delete failed tasks older than daysToKeep (default: 7)
  // call this periodically to prevent failed/ from growing indefinitely
  purgeOldFailed(daysToKeep = 7): number {
    const failedDir = join(this.root, 'failed');
    if (!existsSync(failedDir)) return 0;

    const cutoff = Date.now() - daysToKeep * 24 * 60 * 60 * 1000;
    const files = readdirSync(failedDir).filter(f => f.endsWith('.json') && f !== '.gitkeep');
    let removed = 0;

    for (const file of files) {
      const filePath = join(failedDir, file);
      const mtime = statSync(filePath).mtimeMs;
      if (mtime < cutoff) {
        unlinkSync(filePath);
        removed++;
      }
    }

    return removed;
  }

  // read history log (returns all completed tasks, newest last)
  history(): HistoryEntry[] {
    const historyPath = join(this.root, 'history.jsonl');
    if (!existsSync(historyPath)) return [];

    return readFileSync(historyPath, 'utf-8')
      .split('\n')
      .filter(line => line.trim())
      .map(line => JSON.parse(line) as HistoryEntry);
  }

  private filename(filePath: string): string {
    return filePath.split(/[\\/]/).pop()!;
  }
}
