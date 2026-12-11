import { closePostgresPool } from '../config/postgres.js'
import { ensureNeonVideoSchema } from '../utils/neonVideoStore.js'

try {
  await ensureNeonVideoSchema()
  console.log('Neon video-post table and indexes are ready.')
} finally {
  await closePostgresPool()
}
