// D1-shaped shim over node:sqlite so core code runs offline, unmodified.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

class Stmt {
  constructor(db, sql) { this.db = db; this.sql = sql; this.binds = []; }
  bind(...args) { const s = new Stmt(this.db, this.sql); s.binds = args; return s; }
  async first() { return this.db.prepare(this.sql).get(...this.binds) ?? null; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.binds) }; }
  async run() {
    const r = this.db.prepare(this.sql).run(...this.binds);
    return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}
export function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  for (const f of ['0001_init.sql', '0002_seed_settings.sql', '0003_ses_event_claim.sql',
    '0004_subscriber_is_test.sql', '0005_shadow_checkout.sql'])
    sqlite.exec(readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'));
  const db = {
    prepare: (sql) => new Stmt(sqlite, sql),
    batch: async (stmts) => {
      sqlite.exec('BEGIN');
      try { const out = []; for (const s of stmts) out.push(await s.run()); sqlite.exec('COMMIT'); return out; }
      catch (e) { sqlite.exec('ROLLBACK'); throw e; }
    },
    _sqlite: sqlite,
  };
  return db;
}
