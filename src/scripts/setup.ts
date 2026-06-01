#!/usr/bin/env tsx
import { existsSync, mkdirSync, copyFileSync } from 'fs';
import { execSync } from 'child_process';
import { join } from 'path';
import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import { config } from '../config.js';

interface Check {
  label: string;
  status: 'ok' | 'fixed' | 'warn' | 'fail';
  detail: string;
}

const results: Check[] = [];
let fatal = false;

function ok(label: string, detail: string) {
  results.push({ label, status: 'ok', detail });
}

function fixed(label: string, detail: string) {
  results.push({ label, status: 'fixed', detail });
}

function warn(label: string, detail: string) {
  results.push({ label, status: 'warn', detail });
}

function fail(label: string, detail: string) {
  results.push({ label, status: 'fail', detail });
  fatal = true;
}

function run(cmd: string): { success: boolean; out: string } {
  try {
    const out = execSync(cmd, { stdio: 'pipe', encoding: 'utf-8' }).trim();
    return { success: true, out };
  } catch (e: any) {
    return { success: false, out: e.message ?? '' };
  }
}

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

// ─── Checks ─────────────────────────────────────────────────────────────────

function checkEnv() {
  if (existsSync('.env')) {
    ok('.env', 'found');
  } else if (existsSync('.env.example')) {
    copyFileSync('.env.example', '.env');
    fixed('.env', 'created from .env.example');
  } else {
    warn('.env', 'missing — using built-in defaults');
  }
}

function checkNodeModules() {
  if (existsSync('node_modules')) {
    ok('node_modules', 'already installed');
  } else {
    console.log('\n  Installing npm dependencies...');
    const r = run('npm install');
    if (r.success) fixed('node_modules', 'installed');
    else fail('node_modules', `npm install failed: ${r.out.split('\n')[0]}`);
  }
}

function checkDirectories() {
  const dirs = [
    join(config.tasks.dir, 'pending'),
    join(config.tasks.dir, 'in_progress'),
    join(config.tasks.dir, 'failed'),
    'data',
  ];
  const missing = dirs.filter(d => !existsSync(d));
  if (missing.length === 0) {
    ok('directories', 'all present');
  } else {
    for (const d of missing) ensureDir(d);
    fixed('directories', `created: ${missing.join(', ')}`);
  }
}

function checkOllama(): boolean {
  const r = run('ollama list');
  if (!r.success) {
    fail('ollama', 'not running — start with: ollama serve');
    return false;
  }
  ok('ollama', 'running');
  return true;
}

function checkModel(ollamaRunning: boolean) {
  if (!ollamaRunning) {
    warn('model', 'skipped (ollama not running)');
    return;
  }

  const model = config.ollama.model;
  const r = run('ollama list');
  if (r.out.includes(model)) {
    ok('model', `${model} already pulled`);
  } else {
    console.log(`\n  Pulling model ${model} (this may take a few minutes)...`);
    const pull = run(`ollama pull ${model}`);
    if (pull.success) fixed('model', `${model} pulled`);
    else fail('model', `failed to pull ${model}: ${pull.out.split('\n')[0]}`);
  }
}

function checkBuild() {
  if (existsSync('dist/index.js')) {
    ok('build', 'dist/ is up to date');
  } else {
    console.log('\n  Building TypeScript...');
    const r = run('npx tsc');
    if (r.success) fixed('build', 'compiled successfully');
    else fail('build', `tsc failed: ${r.out.split('\n')[0]}`);
  }
}

function checkVectorDB(ollamaRunning: boolean) {
  if (!existsSync(config.db.path)) {
    if (ollamaRunning) {
      console.log('\n  Indexing codebase (first run)...');
      const r = run('npx tsx src/scripts/index-codebase.ts');
      if (r.success) fixed('vector-db', 'indexed for first time');
      else warn('vector-db', `indexing failed: ${r.out.split('\n')[0]}`);
    } else {
      warn('vector-db', 'no DB yet — run "npm run index" after starting ollama');
    }
    return;
  }

  try {
    const db = new Database(config.db.path);
    sqliteVec.load(db);
    const { count } = db.prepare('SELECT COUNT(*) as count FROM code_embeddings').get() as any;
    db.close();

    if (count > 0) {
      ok('vector-db', `${count} embeddings in DB`);
    } else if (ollamaRunning) {
      console.log('\n  DB empty — indexing codebase...');
      const r = run('npx tsx src/scripts/index-codebase.ts');
      if (r.success) fixed('vector-db', 'indexed successfully');
      else warn('vector-db', 'indexing failed — run "npm run index" manually');
    } else {
      warn('vector-db', 'DB is empty — run "npm run index" after starting ollama');
    }
  } catch {
    warn('vector-db', 'could not read DB — run "npm run index" manually');
  }
}

// ─── Run ────────────────────────────────────────────────────────────────────

console.log('\n=== ENVIRONMENT SETUP CHECK ===\n');

checkEnv();
checkNodeModules();
checkDirectories();
const ollamaRunning = checkOllama();
checkModel(ollamaRunning);
checkBuild();
checkVectorDB(ollamaRunning);

// ─── Report ─────────────────────────────────────────────────────────────────

console.log('\n=== RESULTS ===\n');

const icons: Record<Check['status'], string> = {
  ok: '[OK]   ',
  fixed: '[FIXED]',
  warn: '[WARN] ',
  fail: '[FAIL] ',
};

for (const r of results) {
  console.log(`${icons[r.status]} ${r.label.padEnd(14)} ${r.detail}`);
}

console.log('');

if (fatal) {
  console.error('Setup incomplete. Fix the [FAIL] items above before proceeding.\n');
  process.exit(1);
} else {
  const hasWarns = results.some(r => r.status === 'warn');
  if (hasWarns) {
    console.log('Setup ready (with warnings). Check [WARN] items above.\n');
  } else {
    console.log('Setup complete. Ready to run tasks.\n');
    console.log('  npm run index     — (re)index codebase into vector DB');
    console.log('  npm run process   — run next pending task');
    console.log('  npm run search    — semantic search\n');
  }
}
