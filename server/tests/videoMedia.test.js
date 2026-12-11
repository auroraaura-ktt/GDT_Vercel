import test from 'node:test'
import assert from 'node:assert/strict'

import { createNeonVideoStore } from '../src/utils/neonVideoStore.js'

function createFakePool() {
  const calls = []
  let row = null

  return {
    calls,
    async query(sql, values = []) {
      calls.push({ sql, values })
      if (sql.includes('INSERT INTO miitverse_video_posts')) {
        row = {
          id: values[0],
          user_id: values[1],
          created_at: new Date(values[2]),
          post_data: JSON.parse(values[3]),
          content_type: values[4],
          video_data: values[5],
        }
        return { rowCount: 1, rows: [] }
      }
      if (sql.includes('octet_length(video_data) AS size')) {
        if (!row) return { rowCount: 0, rows: [] }
        let videoData = row.video_data
        if (values[1] === 'suffix') {
          videoData = videoData.subarray(Math.max(videoData.length - values[4], 0))
        } else if (values[1] === 'open') {
          videoData = videoData.subarray(values[2])
        } else if (values[1] === 'closed') {
          videoData = videoData.subarray(values[2], Math.min(values[3] + 1, videoData.length))
        }
        return {
          rowCount: 1,
          rows: [{
            content_type: row.content_type,
            size: row.video_data.length,
            video_data: videoData,
          }],
        }
      }
      if (sql.includes('SELECT content_type, video_data')) {
        return { rowCount: row ? 1 : 0, rows: row ? [row] : [] }
      }
      if (sql.includes('SELECT id, user_id, created_at, post_data')) {
        if (!row || (values[0] && row.user_id !== values[0])) {
          return { rowCount: 0, rows: [] }
        }
        return { rowCount: 1, rows: [row] }
      }
      if (sql.includes('UPDATE miitverse_video_posts')) {
        if (!row || row.id !== values[0]) return { rowCount: 0, rows: [] }
        row.user_id = values[1]
        row.created_at = new Date(values[2])
        row.post_data = JSON.parse(values[3])
        if (values[4]) {
          row.video_data = values[5]
          row.content_type = values[7]
        } else if (values[6]) {
          row.video_data = null
          row.content_type = null
        }
        return { rowCount: 1, rows: [] }
      }
      if (sql.includes('DELETE FROM miitverse_video_posts')) {
        const found = row?.id === values[0]
        row = found ? null : row
        return { rowCount: found ? 1 : 0, rows: [] }
      }
      return { rowCount: 0, rows: [] }
    },
  }
}

test('Neon video posts keep metadata and bytes together through their lifecycle', async () => {
  const pool = createFakePool()
  const store = createNeonVideoStore(() => pool)
  const videoData = Buffer.from('video-test-data')
  const post = {
    id: 'neon-video-post',
    userId: 'video-owner',
    username: 'Video Owner',
    content: 'A short clip',
    image: null,
    media: [{
      url: '/api/social/videos/neon-video-post',
      type: 'video/mp4',
      name: 'clip.mp4',
      size: videoData.length,
    }],
    createdAt: '2026-12-11T00:00:00.000Z',
    visibility: 'public',
  }

  const created = await store.createVideoPost(post, videoData, 'video/mp4')
  assert.equal(created.storageBackend, 'neon')

  const insert = pool.calls.find((call) => call.sql.includes('INSERT INTO miitverse_video_posts'))
  assert.equal(insert.values[0], post.id)
  assert.equal(insert.values[4], 'video/mp4')
  assert.deepEqual(insert.values[5], videoData)

  const [listedPost] = await store.listVideoPosts({ userId: post.userId })
  assert.equal(listedPost.id, post.id)
  assert.equal(listedPost.storageBackend, 'neon')
  const listQuery = pool.calls.find((call) =>
    call.sql.includes('SELECT id, user_id, created_at, post_data')
  )
  assert.equal(listQuery.sql.includes('video_data'), false)

  const storedVideo = await store.getVideoFile(post.id)
  assert.equal(storedVideo.content_type, 'video/mp4')
  assert.deepEqual(storedVideo.video_data, videoData)

  const firstRange = await store.getVideoFileRange(post.id, {
    kind: 'closed',
    start: 2,
    end: 6,
  })
  assert.equal(firstRange.size, videoData.length)
  assert.deepEqual(firstRange.video_data, videoData.subarray(2, 7))
  const rangeQuery = pool.calls.find((call) => call.sql.includes('octet_length(video_data) AS size'))
  assert.deepEqual(rangeQuery.values.slice(1), ['closed', 2, 6, 0])

  await store.updateVideoPost({ ...created, likes: 1 })
  const preservedVideo = await store.getVideoFile(post.id)
  assert.deepEqual(preservedVideo.video_data, videoData)

  await store.updateVideoPost({ ...created, media: [] })
  const removedVideo = await store.getVideoFile(post.id)
  assert.equal(removedVideo.video_data, null)
  assert.equal(removedVideo.content_type, null)

  assert.equal(await store.deleteVideoPost(post.id), true)
})
