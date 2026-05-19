import { readdirSync, readFileSync, renameSync, writeFileSync, unlinkSync, existsSync } from 'fs';
import { join } from 'path';
import type { Task } from '../types/index.js';

export type TaskStatus = 'pending' | 'in_progress' | 'done' | 'failed';

export interface TaskFile {
  task: Task;
  filePath: string;
}

export class TaskQueue {
  private readonly root: string;

  constructor(root = './tasks') {
    this.root = root;
  }

  // returns the next task in pending/, sorted by filename (alphabetical = creation order)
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

  // pending → in_progress; returns the new file path
  markInProgress(taskFile: TaskFile): TaskFile {
    const dest = join(this.root, 'in_progress', this.filename(taskFile.filePath));
    renameSync(taskFile.filePath, dest);
    return { task: taskFile.task, filePath: dest };
  }

  // in_progress → done
  markDone(taskFile: TaskFile): void {
    const updated = { ...taskFile.task, status: 'done' as const, completedAt: new Date().toISOString() };
    const dest = join(this.root, 'done', this.filename(taskFile.filePath));
    writeFileSync(dest, JSON.stringify(updated, null, 2), 'utf-8');
    unlinkSync(taskFile.filePath);
  }

  // in_progress → failed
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

  private filename(filePath: string): string {
    return filePath.split(/[\\/]/).pop()!;
  }
}
