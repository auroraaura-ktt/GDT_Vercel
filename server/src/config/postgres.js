import { Pool } from 'pg'

import './env.js'

let pool

export function getPostgresPool() {
  if (!pool) {
    const connectionString =
      process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_PRISMA_URL

    if (!connectionString && !process.env.PGHOST) {
      throw new Error('Neon PostgreSQL is not configured.')
    }

    pool = new Pool({
      ...(connectionString ? { connectionString } : {}),
      max: 3,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    })
  }

  return pool
}

export async function closePostgresPool() {
  if (!pool) return
  await pool.end()
  pool = null
}
