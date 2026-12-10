import test from 'node:test'
import assert from 'node:assert/strict'

import { persistUserToMongo } from '../src/utils/userPersistence.js'

test('persists user records to MongoDB', async () => {
  let writtenUser = null
  const persistedUser = { id: 'user-1', email: 'alice@example.com' }

  const result = await persistUserToMongo(
    { id: 'user-1', email: 'alice@example.com' },
    {
      mongoWriter: async (user) => {
        writtenUser = user
        return persistedUser
      },
    }
  )

  assert.deepEqual(writtenUser, { id: 'user-1', email: 'alice@example.com' })
  assert.equal(result, persistedUser)
})

test('requires a user id or email before persisting', async () => {
  await assert.rejects(persistUserToMongo({}), /User id or email is required/)
})

test('reports when MongoDB does not return the persisted user', async () => {
  await assert.rejects(
    persistUserToMongo({ id: 'user-1' }, { mongoWriter: async () => null }),
    /MongoDB did not return the persisted user/
  )
})
