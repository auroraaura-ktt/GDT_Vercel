import { getPostgresPool } from '../config/postgres.js'

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS miitverse_video_posts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    post_data JSONB NOT NULL,
    content_type TEXT,
    video_data BYTEA,
    CONSTRAINT miitverse_video_posts_content_type_check
      CHECK (
        (video_data IS NULL AND content_type IS NULL) OR
        (video_data IS NOT NULL AND content_type IN ('video/mp4', 'video/webm'))
      )
  )
`

export function createNeonVideoStore(getPool = getPostgresPool) {
  let schemaPromise

  async function ensureSchema() {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        const pool = getPool()
        await pool.query(CREATE_TABLE)
        await pool.query(`
          CREATE INDEX IF NOT EXISTS miitverse_video_posts_created_at_idx
          ON miitverse_video_posts (created_at DESC)
        `)
        await pool.query(`
          CREATE INDEX IF NOT EXISTS miitverse_video_posts_user_id_created_at_idx
          ON miitverse_video_posts (user_id, created_at DESC)
        `)
      })()
    }

    try {
      await schemaPromise
    } catch (error) {
      schemaPromise = null
      throw error
    }
  }

  function normalizePost(post) {
    const createdAt = post.createdAt ? new Date(post.createdAt) : new Date()
    return {
      ...post,
      id: String(post.id),
      userId: String(post.userId),
      createdAt: createdAt.toISOString(),
      storageBackend: 'neon',
    }
  }

  function postFromRow(row) {
    const post = row.post_data
    return {
      ...post,
      id: String(post.id ?? row.id),
      userId: String(post.userId ?? row.user_id),
      createdAt: row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString(),
      storageBackend: 'neon',
    }
  }

  async function listVideoPosts({ userId = null, includeSuspended = false } = {}) {
    await ensureSchema()
    const result = await getPool().query(
      `SELECT id, user_id, created_at, post_data
       FROM miitverse_video_posts
       WHERE ($1::text IS NULL OR user_id = $1)
         AND ($2::boolean OR post_data->>'suspended' IS DISTINCT FROM 'true')
       ORDER BY created_at DESC`,
      [userId == null ? null : String(userId), Boolean(includeSuspended)]
    )
    return result.rows.map(postFromRow)
  }

  async function findVideoPost(postId, { includeSuspended = true } = {}) {
    await ensureSchema()
    const result = await getPool().query(
      `SELECT id, user_id, created_at, post_data
       FROM miitverse_video_posts
       WHERE id = $1
         AND ($2::boolean OR post_data->>'suspended' IS DISTINCT FROM 'true')
       LIMIT 1`,
      [String(postId), Boolean(includeSuspended)]
    )
    return result.rows[0] ? postFromRow(result.rows[0]) : null
  }

  async function createVideoPost(post, videoData, contentType) {
    if (!Buffer.isBuffer(videoData) || !['video/mp4', 'video/webm'].includes(contentType)) {
      throw new Error('A supported video file is required to create a Neon video post.')
    }

    await ensureSchema()
    const normalizedPost = normalizePost(post)
    await getPool().query(
      `INSERT INTO miitverse_video_posts
        (id, user_id, created_at, post_data, content_type, video_data)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
      [
        normalizedPost.id,
        normalizedPost.userId,
        normalizedPost.createdAt,
        JSON.stringify(normalizedPost),
        contentType,
        videoData,
      ]
    )
    return normalizedPost
  }

  async function updateVideoPost(post, { videoData = null, contentType = null } = {}) {
    await ensureSchema()
    const normalizedPost = normalizePost(post)
    const hasVideo = (normalizedPost.media || []).some((item) =>
      typeof item === 'object' && item && String(item.type || '').startsWith('video/')
    )
    const replacesVideo = Buffer.isBuffer(videoData)
    if (replacesVideo && !['video/mp4', 'video/webm'].includes(contentType)) {
      throw new Error('Only MP4 and WebM videos can be stored in Neon.')
    }

    const result = await getPool().query(
      `UPDATE miitverse_video_posts
       SET user_id = $2,
           created_at = $3,
           post_data = $4::jsonb,
           video_data = CASE WHEN $5::boolean THEN $6::bytea
                             WHEN $7::boolean THEN NULL
                             ELSE video_data END,
           content_type = CASE WHEN $5::boolean THEN $8::text
                               WHEN $7::boolean THEN NULL
                               ELSE content_type END
       WHERE id = $1`,
      [
        normalizedPost.id,
        normalizedPost.userId,
        normalizedPost.createdAt,
        JSON.stringify(normalizedPost),
        replacesVideo,
        replacesVideo ? videoData : null,
        !hasVideo,
        replacesVideo ? contentType : null,
      ]
    )
    if (result.rowCount !== 1) {
      throw new Error('Neon video post was not found for update.')
    }
    return normalizedPost
  }

  async function getVideoFile(postId) {
    await ensureSchema()
    const result = await getPool().query(
      `SELECT content_type, video_data
       FROM miitverse_video_posts
       WHERE id = $1`,
      [String(postId)]
    )
    return result.rows[0] || null
  }

  async function getVideoFileRange(postId, range = { kind: 'full' }) {
    await ensureSchema()
    const kind = ['full', 'suffix', 'open', 'closed'].includes(range?.kind)
      ? range.kind
      : 'full'
    const start = Number.isSafeInteger(range?.start) ? range.start : 0
    const end = Number.isSafeInteger(range?.end) ? range.end : 0
    const suffixLength = Number.isSafeInteger(range?.suffixLength) ? range.suffixLength : 0
    const result = await getPool().query(
      `SELECT content_type,
              octet_length(video_data) AS size,
              CASE $2::text
                WHEN 'suffix' THEN substring(
                  video_data FROM GREATEST(octet_length(video_data) - $5::integer, 0) + 1
                )
                WHEN 'open' THEN substring(video_data FROM $3::integer + 1)
                WHEN 'closed' THEN substring(
                  video_data FROM $3::integer + 1 FOR GREATEST(
                    LEAST($4::integer, octet_length(video_data) - 1) - $3::integer + 1,
                    0
                  )
                )
                ELSE video_data
              END AS video_data
       FROM miitverse_video_posts
       WHERE id = $1`,
      [String(postId), kind, start, end, suffixLength]
    )
    return result.rows[0] || null
  }

  async function deleteVideoPost(postId) {
    await ensureSchema()
    const result = await getPool().query(
      'DELETE FROM miitverse_video_posts WHERE id = $1',
      [String(postId)]
    )
    return result.rowCount > 0
  }

  return {
    ensureSchema,
    listVideoPosts,
    findVideoPost,
    createVideoPost,
    updateVideoPost,
    getVideoFile,
    getVideoFileRange,
    deleteVideoPost,
  }
}

const neonVideoStore = createNeonVideoStore()

export const ensureNeonVideoSchema = (...args) => neonVideoStore.ensureSchema(...args)
export const listNeonVideoPosts = (...args) => neonVideoStore.listVideoPosts(...args)
export const findNeonVideoPost = (...args) => neonVideoStore.findVideoPost(...args)
export const createNeonVideoPost = (...args) => neonVideoStore.createVideoPost(...args)
export const updateNeonVideoPost = (...args) => neonVideoStore.updateVideoPost(...args)
export const getNeonVideoFile = (...args) => neonVideoStore.getVideoFile(...args)
export const getNeonVideoFileRange = (...args) => neonVideoStore.getVideoFileRange(...args)
export const deleteNeonVideoPost = (...args) => neonVideoStore.deleteVideoPost(...args)
