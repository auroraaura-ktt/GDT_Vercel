import test from 'node:test'
import assert from 'node:assert/strict'

import { registerUser } from '../src/controllers/authController.js'
import {
  getRegistrationOptions,
  registerUniversityIdentity,
  reviewRegistrationApplication,
  updateRegistrationSettings,
} from '../src/controllers/registrationController.js'
import {
  requireAccountReadAccess,
  requireApprovedAccount,
  resolveAccountAccess,
} from '../src/middleware/accountAccessMiddleware.js'
import {
  isRegistrationMethodEnabled,
  serializeRegistrationOptions,
} from '../src/utils/registrationAvailability.js'

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('registration options cover all four availability combinations', () => {
  const combinations = [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ]

  for (const [method1Enabled, method2Enabled] of combinations) {
    const settings = { method1Enabled, method2Enabled }
    assert.deepEqual(serializeRegistrationOptions(settings), {
      method1Enabled,
      method2Enabled,
      allowedEmailDomain: '@miit.edu.mm',
      allowAllDomains: false,
    })
    assert.equal(isRegistrationMethodEnabled(settings, 'method1'), method1Enabled)
    assert.equal(isRegistrationMethodEnabled(settings, 'method2'), method2Enabled)
  }
})

test('closed Method 1 rejects direct API registration', async () => {
  const res = createResponse()

  await registerUser(
    { body: { username: 'student', email: 'student@miit.edu.mm', password: 'Secret123!' } },
    res,
    { getSettings: async () => ({ method1Enabled: false }) }
  )

  assert.equal(res.statusCode, 403)
  assert.equal(res.body.code, 'REGISTRATION_METHOD_CLOSED')
})

test('Method 1 uses the administrator-configured university domain', async () => {
  const res = createResponse()

  await registerUser(
    {
      body: {
        username: 'student',
        email: 'student@miit.edu.mm',
        password: 'Secret123!',
      },
    },
    res,
    {
      getSettings: async () => ({
        method1Enabled: true,
        allowedEmailDomain: '@university.edu',
      }),
    }
  )

  assert.equal(res.statusCode, 400)
  assert.match(res.body.message, /@university\.edu/)
})

test('closed Method 2 rejects direct API registration', async () => {
  const res = createResponse()

  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'MIIT-001',
        email: 'student@miit.edu.mm',
        password: 'Secret123!',
      },
    },
    res,
    { getSettings: async () => ({ method2Enabled: false }) }
  )

  assert.equal(res.statusCode, 403)
  assert.equal(res.body.code, 'REGISTRATION_METHOD_CLOSED')
})

test('settings retrieval failures fail closed for public options and registrations', async () => {
  const failingSettings = async () => {
    throw new Error('MongoDB unavailable')
  }

  const optionsRes = createResponse()
  await getRegistrationOptions({}, optionsRes, { getSettings: failingSettings })
  assert.equal(optionsRes.statusCode, 503)

  const method1Res = createResponse()
  await registerUser(
    { body: { username: 'student', email: 'student@miit.edu.mm', password: 'Secret123!' } },
    method1Res,
    { getSettings: failingSettings }
  )
  assert.equal(method1Res.statusCode, 503)

  const method2Res = createResponse()
  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'MIIT-001',
        email: 'student@miit.edu.mm',
        password: 'Secret123!',
      },
    },
    method2Res,
    { getSettings: failingSettings }
  )
  assert.equal(method2Res.statusCode, 503)

})

test('open Method 2 creates an active pending university application and returns login', async () => {
  const res = createResponse()
  let persistedUser = null

  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'MIIT-001',
        email: 'Student@MIIT.EDU.MM',
        password: 'Secret123!',
      },
    },
    res,
    {
      getSettings: async () => ({ method2Enabled: true }),
      getMongoUser: async () => null,
      getStudentUser: async () => null,
      persistUser: async (user) => {
        persistedUser = user
        return user
      },
    }
  )

  assert.equal(res.statusCode, 201)
  assert.ok(res.body.token)
  assert.equal(res.body.user.accountStatus, 'ACTIVE')
  assert.equal(res.body.user.reviewStatus, 'PENDING')
  assert.equal(persistedUser.reviewStatus, 'PENDING')
  assert.equal(persistedUser.registrationMethod, 'UNIVERSITY_APPROVAL')
})

test('open Method 2 rejects duplicate student IDs', async () => {
  const res = createResponse()

  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'MIIT-001',
        email: 'student@miit.edu.mm',
        password: 'Secret123!',
      },
    },
    res,
    {
      getSettings: async () => ({ method2Enabled: true }),
      getMongoUser: async () => null,
      getStudentUser: async () => ({ id: 'existing-user' }),
    }
  )

  assert.equal(res.statusCode, 409)
  assert.equal(res.body.conflict.field, 'studentId')
})

test('open Method 2 rejects duplicate university emails', async () => {
  const res = createResponse()

  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'MIIT-001',
        email: 'student@miit.edu.mm',
        password: 'Secret123!',
      },
    },
    res,
    {
      getSettings: async () => ({ method2Enabled: true }),
      getMongoUser: async () => ({ id: 'existing-user' }),
      getStudentUser: async () => null,
    }
  )

  assert.equal(res.statusCode, 409)
  assert.equal(res.body.conflict.field, 'email')
})

test('Method 2 uses the administrator-configured university domain', async () => {
  const res = createResponse()

  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'UNI-001',
        email: 'student@miit.edu.mm',
        password: 'Secret123!',
      },
    },
    res,
    {
      getSettings: async () => ({
        method2Enabled: true,
        allowedEmailDomain: '@university.edu',
      }),
    }
  )

  assert.equal(res.statusCode, 400)
  assert.match(res.body.message, /@university\.edu/)
})

test('admin settings changes are persisted and audited', async () => {
  const res = createResponse()
  let audit = null

  await updateRegistrationSettings(
    {
      user: { id: 'admin-1' },
      body: { method1Enabled: false, method2Enabled: true },
    },
    res,
    {
      updateSettings: async (fields, adminId) => ({
        ...fields,
        updatedAt: new Date(),
        updatedBy: adminId,
      }),
      createAudit: async (record) => {
        audit = record
      },
    }
  )

  assert.equal(res.statusCode, 200)
  assert.equal(res.body.settings.method1Enabled, false)
  assert.equal(res.body.settings.method2Enabled, true)
  assert.equal(audit.action, 'REGISTRATION_METHODS_UPDATED')
})

test('admin can configure a case-insensitive allowed university domain', async () => {
  const res = createResponse()

  await updateRegistrationSettings(
    {
      user: { id: 'admin-1' },
      body: { allowedEmailDomain: 'UNIVERSITY.EDU' },
    },
    res,
    {
      updateSettings: async (fields, adminId) => ({
        ...fields,
        updatedAt: new Date(),
        updatedBy: adminId,
      }),
      createAudit: async () => {},
    }
  )

  assert.equal(res.statusCode, 200)
  assert.equal(res.body.settings.allowedEmailDomain, '@university.edu')
})

test('admin can enable and disable all-domain registration', async () => {
  const res = createResponse()

  await updateRegistrationSettings(
    {
      user: { id: 'admin-1' },
      body: { allowAllDomains: true },
    },
    res,
    {
      updateSettings: async (fields, adminId) => ({
        ...fields,
        updatedAt: new Date(),
        updatedBy: adminId,
      }),
      createAudit: async () => {},
    }
  )

  assert.equal(res.statusCode, 200)
  assert.equal(res.body.settings.allowAllDomains, true)
})

test('Method 2 accepts a valid non-university domain when all domains are enabled', async () => {
  const res = createResponse()

  await registerUniversityIdentity(
    {
      body: {
        fullName: 'Student Name',
        studentId: 'OTHER-001',
        email: 'student@gmail.com',
        password: 'Secret123!',
      },
    },
    res,
    {
      getSettings: async () => ({
        method2Enabled: true,
        allowedEmailDomain: '@miit.edu.mm',
        allowAllDomains: true,
      }),
      getMongoUser: async () => null,
      getStudentUser: async () => null,
      persistUser: async () => {},
    }
  )

  assert.equal(res.statusCode, 201)
})

test('application approval and rejection are audited', async () => {
  const approvedRes = createResponse()
  const rejectedRes = createResponse()
  const auditActions = []

  await reviewRegistrationApplication(
    {
      user: { id: 'admin-1' },
      params: { id: 'student-1' },
      body: { reviewStatus: 'APPROVED' },
    },
    approvedRes,
    {
      reviewApplication: async () => ({
        id: 'student-1',
        username: 'Student',
        email: 'student@miit.edu.mm',
        role: 'user',
        reviewStatus: 'APPROVED',
      }),
      createAudit: async (record) => auditActions.push(record.action),
    }
  )

  await reviewRegistrationApplication(
    {
      user: { id: 'admin-1' },
      params: { id: 'student-1' },
      body: { reviewStatus: 'REJECTED', reason: 'Student identity could not be verified.' },
    },
    rejectedRes,
    {
      reviewApplication: async () => ({
        id: 'student-1',
        username: 'Student',
        email: 'student@miit.edu.mm',
        role: 'user',
        reviewStatus: 'REJECTED',
      }),
      createAudit: async (record) => auditActions.push(record.action),
    }
  )

  assert.equal(approvedRes.statusCode, 200)
  assert.equal(rejectedRes.statusCode, 200)
  assert.deepEqual(auditActions, ['APPLICATION_APPROVED', 'APPLICATION_REJECTED'])
})

test('existing accounts remain approved while pending and rejected accounts resolve correctly', () => {
  assert.deepEqual(resolveAccountAccess({}), {
    accountStatus: 'ACTIVE',
    reviewStatus: 'APPROVED',
    suspended: false,
  })
  assert.equal(resolveAccountAccess({ reviewStatus: 'PENDING' }).reviewStatus, 'PENDING')
  assert.equal(resolveAccountAccess({ reviewStatus: 'REJECTED' }).reviewStatus, 'REJECTED')
})

test('pending applicants can read but cannot mutate', async () => {
  const pendingUser = { id: 'pending-1', role: 'user', reviewStatus: 'PENDING' }
  const readRes = createResponse()
  const mutationRes = createResponse()
  let readNextCalled = false

  await requireAccountReadAccess(
    { user: { id: 'pending-1' } },
    readRes,
    () => { readNextCalled = true },
    { getUser: async () => pendingUser }
  )

  await requireApprovedAccount(
    { user: { id: 'pending-1' } },
    mutationRes,
    () => {},
    { getUser: async () => pendingUser }
  )

  assert.equal(readNextCalled, true)
  assert.equal(mutationRes.statusCode, 403)
  assert.equal(mutationRes.body.reviewStatus, 'PENDING')
})

test('rejected applicants are denied normal read and mutation access', async () => {
  const rejectedUser = { id: 'rejected-1', role: 'user', reviewStatus: 'REJECTED' }
  const readRes = createResponse()
  const mutationRes = createResponse()

  await requireAccountReadAccess(
    { user: { id: 'rejected-1' } },
    readRes,
    () => {},
    { getUser: async () => rejectedUser }
  )

  await requireApprovedAccount(
    { user: { id: 'rejected-1' } },
    mutationRes,
    () => {},
    { getUser: async () => rejectedUser }
  )

  assert.equal(readRes.statusCode, 403)
  assert.equal(mutationRes.statusCode, 403)
  assert.equal(mutationRes.body.reviewStatus, 'REJECTED')
})
