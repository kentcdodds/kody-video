import type { SyncKv } from '../../src/lib/sync-rooms'

export interface KodySql {
  sql(query: string, params?: Array<string | number>): Promise<unknown>
  sqlBatch(statements: Array<{ query: string; params?: Array<string | number> }>): Promise<unknown>
}

export function createKodyStorage(open: () => KodySql, now = Date.now): SyncKv {
  let db: KodySql | undefined
  let ready: Promise<unknown> | undefined

  async function storage() {
    db ??= open()
    ready ??= db.sqlBatch([
      {
        query: `CREATE TABLE IF NOT EXISTS video_kv (
          key TEXT PRIMARY KEY, value TEXT NOT NULL, expires_at INTEGER NOT NULL
        )`,
      },
      { query: 'CREATE INDEX IF NOT EXISTS video_kv_expiry ON video_kv(expires_at)' },
    ])
    await ready
    return db
  }

  return {
    async get(key) {
      const result = (await (await storage()).sql(
        'SELECT value FROM video_kv WHERE key = ? AND expires_at > ?',
        [key, now()],
      )) as { rows: Array<{ value: string }> }
      return result.rows[0]?.value ?? null
    },
    async put(key, value, options) {
      const store = await storage()
      const writtenAt = now()
      await store.sqlBatch([
        { query: 'DELETE FROM video_kv WHERE expires_at <= ?', params: [writtenAt] },
        {
          query: `INSERT INTO video_kv (key, value, expires_at) VALUES (?, ?, ?)
            ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at`,
          params: [key, value, writtenAt + (options?.expirationTtl ?? 600) * 1000],
        },
      ])
    },
    async delete(key) {
      await (await storage()).sql('DELETE FROM video_kv WHERE key = ?', [key])
    },
  }
}
