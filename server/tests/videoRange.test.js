import test from 'node:test'
import assert from 'node:assert/strict'

import { parseByteRange, parseByteRangeRequest } from '../src/utils/videoRange.js'

test('video range parser supports initial, open-ended, and suffix byte requests', () => {
  assert.deepEqual(parseByteRange(null, 100), { start: 0, end: 99, partial: false })
  assert.deepEqual(parseByteRange('bytes=10-19', 100), { start: 10, end: 19, partial: true })
  assert.deepEqual(parseByteRange('bytes=10-', 100), { start: 10, end: 99, partial: true })
  assert.deepEqual(parseByteRange('bytes=-10', 100), { start: 90, end: 99, partial: true })
  assert.deepEqual(parseByteRange('bytes=90-200', 100), { start: 90, end: 99, partial: true })
})

test('video range parser rejects malformed and unsatisfiable requests', () => {
  for (const range of ['items=0-1', 'bytes=-0', 'bytes=100-', 'bytes=5-4', 'bytes=0-1,3-4']) {
    assert.equal(parseByteRange(range, 100), null)
  }
  assert.equal(parseByteRange('bytes=0-', 0), null)
})

test('video range requests normalize into database-safe selectors', () => {
  assert.deepEqual(parseByteRangeRequest(null), {
    kind: 'full',
    start: 0,
    end: 0,
    suffixLength: 0,
  })
  assert.deepEqual(parseByteRangeRequest('bytes=5-12'), {
    kind: 'closed',
    start: 5,
    end: 12,
    suffixLength: 0,
  })
  assert.deepEqual(parseByteRangeRequest('bytes=5-'), {
    kind: 'open',
    start: 5,
    end: 0,
    suffixLength: 0,
  })
  assert.deepEqual(parseByteRangeRequest('bytes=-12'), {
    kind: 'suffix',
    start: 0,
    end: 0,
    suffixLength: 12,
  })
  assert.equal(parseByteRangeRequest('bytes=1-2,5-6').kind, 'full')
})
