import test from 'node:test'
import assert from 'node:assert/strict'

import { doesPageAccountAlreadyExist, doesUserAlreadyExist, findPageAccountConflict } from '../src/controllers/authController.js'

const existingPageEmail = 'miitverse@miitverse.com'

const mockPageUser = {
  id: 'page-123',
  username: 'Student Affair',
  email: existingPageEmail,
  role: 'page',
}

function createPayload(email, username) {
  return { email, username }
}

test('page account duplicate detection rejects when email already exists in MongoDB', async () => {
  const payload = createPayload(existingPageEmail, 'newpage')
  const exists = await doesPageAccountAlreadyExist(payload, {
    getUser: async (identifier) => (identifier === existingPageEmail ? mockPageUser : null),
  })

  assert.equal(exists, true)
})

test('page account conflict identifies an already-used email address', async () => {
  const conflict = await findPageAccountConflict(createPayload(existingPageEmail, 'newpage'), {
    getUser: async (identifier) => (identifier === existingPageEmail ? mockPageUser : null),
  })

  assert.equal(conflict.field, 'email')
})

test('page account duplicate detection allows a repeated page name when the email is new', async () => {
  const payload = createPayload('newpage@miitverse.com', 'Student Affair')
  const exists = await doesPageAccountAlreadyExist(payload, {
    getUser: async (identifier) => (identifier === existingPageEmail ? mockPageUser : null),
  })

  assert.equal(exists, false)
})

test('user duplicate detection checks the MongoDB email record', async () => {
  const existing = await doesUserAlreadyExist('used@miit.edu.mm', {
    getMongoUser: async (email) => (email === 'used@miit.edu.mm' ? mockPageUser : null),
  })
  const missing = await doesUserAlreadyExist('new@miit.edu.mm', {
    getMongoUser: async () => null,
  })

  assert.equal(existing, true)
  assert.equal(missing, false)
})
