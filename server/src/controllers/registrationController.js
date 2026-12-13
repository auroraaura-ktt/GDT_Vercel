import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'

import { env } from '../config/env.js'
import {
  normalizeEmail,
  normalizeRegistrationDomain,
  isValidRegistrationEmail,
} from '../utils/accountAccess.js'
import {
  createRegistrationAuditInMongo,
  getRegistrationSettingsFromMongo,
  listRegistrationAuditFromMongo,
  updateRegistrationSettingsInMongo,
} from '../utils/registrationPersistence.js'
import { serializeRegistrationOptions } from '../utils/registrationAvailability.js'
import {
  getUserByStudentId,
  getUserFromMongo,
  listUniversityApplicationsFromMongo,
  persistUserToMongo,
  reviewUniversityApplicationInMongo,
} from '../utils/userPersistence.js'

function serializeRegistrationUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role || 'user',
    fullName: user.fullName || '',
    studentId: user.studentId || '',
    accountStatus: user.accountStatus || 'ACTIVE',
    reviewStatus: user.reviewStatus || 'PENDING',
    registrationMethod: user.registrationMethod || 'UNIVERSITY_APPROVAL',
    rejectionReason: user.rejectionReason || '',
  }
}

async function loadSettings(res, getSettings = getRegistrationSettingsFromMongo) {
  try {
    return await getSettings()
  } catch (error) {
    console.error('Registration settings retrieval failed:', error.message)
    res.status(503).json({ message: 'Registration availability could not be verified' })
    return null
  }
}

export async function getRegistrationOptions(req, res, deps = {}) {
  const settings = await loadSettings(res, deps.getSettings)
  if (!settings) return

  return res.json({ methods: serializeRegistrationOptions(settings) })
}

export async function registerUniversityIdentity(req, res, deps = {}) {
  const getSettings = deps.getSettings || getRegistrationSettingsFromMongo
  const settings = await loadSettings(res, getSettings)
  if (!settings) return

  if (settings.method2Enabled !== true) {
    return res.status(403).json({
      message: 'University identity approval registration is currently closed.',
      code: 'REGISTRATION_METHOD_CLOSED',
    })
  }

  const { fullName, studentId, email, password } = req.body || {}
  const normalizedFullName = String(fullName || '').trim()
  const normalizedStudentId = String(studentId || '').trim()
  const normalizedEmail = normalizeEmail(email)

  if (!normalizedFullName || !normalizedStudentId || !normalizedEmail || !password) {
    return res.status(400).json({
      message: 'fullName, studentId, email, and password are required',
    })
  }

  if (!isValidRegistrationEmail(
    normalizedEmail,
    settings.allowedEmailDomain,
    settings.allowAllDomains
  )) {
    if (settings.allowAllDomains === true) {
      return res.status(400).json({
        message: 'Enter a valid email address.',
      })
    }

    return res.status(400).json({
      message: `Only ${settings.allowedEmailDomain || '@miit.edu.mm'} email addresses are allowed for registration.`,
    })
  }

  try {
    const getMongoUser = deps.getMongoUser || getUserFromMongo
    const getStudentUser = deps.getStudentUser || getUserByStudentId
    const existingEmail = await getMongoUser(normalizedEmail)
    const existingStudentId = await getStudentUser(normalizedStudentId)

    if (existingEmail) {
      return res.status(409).json({
        message: 'An account already uses this university email.',
        conflict: { field: 'email' },
      })
    }

    if (existingStudentId) {
      return res.status(409).json({
        message: 'An account already uses this student ID.',
        conflict: { field: 'studentId' },
      })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const userData = {
      id: randomUUID(),
      username: normalizedFullName,
      fullName: normalizedFullName,
      studentId: normalizedStudentId,
      email: normalizedEmail,
      passwordHash,
      role: 'user',
      verified: false,
      accountStatus: 'ACTIVE',
      reviewStatus: 'PENDING',
      registrationMethod: 'UNIVERSITY_APPROVAL',
      createdAt: new Date().toISOString(),
    }

    const persistUser = deps.persistUser || persistUserToMongo
    await persistUser(userData)

    const token = jwt.sign(
      {
        id: userData.id,
        role: userData.role,
        username: userData.username,
        email: userData.email,
        accountStatus: userData.accountStatus,
        reviewStatus: userData.reviewStatus,
      },
      env.jwtSecret,
      { expiresIn: '7d' }
    )

    return res.status(201).json({
      message: 'University identity application submitted. Your account is pending review.',
      token,
      user: serializeRegistrationUser(userData),
    })
  } catch (error) {
    if (error?.code === 11000) {
      const duplicateField = error?.keyPattern?.studentId || String(error?.message || '').includes('studentId')
        ? 'studentId'
        : 'email'
      return res.status(409).json({
        message: duplicateField === 'studentId'
          ? 'An account already uses this student ID.'
          : 'An account already uses this university email.',
        conflict: { field: duplicateField },
      })
    }

    console.error('University identity registration failed:', error.message)
    return res.status(500).json({ message: 'University identity registration failed' })
  }
}

export async function getRegistrationSettings(req, res, deps = {}) {
  const settings = await loadSettings(res, deps.getSettings)
  if (!settings) return

  return res.json({
    settings: {
      method1Enabled: settings.method1Enabled === true,
      method2Enabled: settings.method2Enabled === true,
      allowedEmailDomain: settings.allowedEmailDomain || '@miit.edu.mm',
      allowAllDomains: settings.allowAllDomains === true,
      updatedAt: settings.updatedAt || null,
      updatedBy: settings.updatedBy || '',
    },
  })
}

export async function updateRegistrationSettings(req, res, deps = {}) {
  const {
    method1Enabled,
    method2Enabled,
    allowedEmailDomain,
    allowAllDomains,
  } = req.body || {}

  if (
    typeof method1Enabled !== 'boolean' &&
    typeof method2Enabled !== 'boolean' &&
    typeof allowedEmailDomain !== 'string' &&
    typeof allowAllDomains !== 'boolean'
  ) {
    return res.status(400).json({
      message: 'Provide method1Enabled, method2Enabled, or allowAllDomains as a boolean, or allowedEmailDomain as a string.',
    })
  }

  const fields = {}
  if (typeof method1Enabled === 'boolean') fields.method1Enabled = method1Enabled
  if (typeof method2Enabled === 'boolean') fields.method2Enabled = method2Enabled
  if (typeof allowAllDomains === 'boolean') fields.allowAllDomains = allowAllDomains
  if (typeof allowedEmailDomain === 'string') {
    const normalizedDomain = normalizeRegistrationDomain(allowedEmailDomain)
    const domainName = normalizedDomain.slice(1)

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/.test(domainName)) {
      return res.status(400).json({
        message: 'allowedEmailDomain must be a valid domain such as miit.edu.mm.',
      })
    }

    fields.allowedEmailDomain = normalizedDomain
  }

  try {
    const updateSettings = deps.updateSettings || updateRegistrationSettingsInMongo
    const settings = await updateSettings(fields, req.user.id)

    const createAudit = deps.createAudit || createRegistrationAuditInMongo
    await createAudit({
      action: 'REGISTRATION_METHODS_UPDATED',
      adminId: req.user.id,
      details: fields,
    })

    return res.json({
      message: 'Registration availability updated.',
      settings: {
        method1Enabled: settings.method1Enabled === true,
        method2Enabled: settings.method2Enabled === true,
        allowedEmailDomain: settings.allowedEmailDomain || '@miit.edu.mm',
        allowAllDomains: settings.allowAllDomains === true,
        updatedAt: settings.updatedAt || null,
        updatedBy: settings.updatedBy || '',
      },
    })
  } catch (error) {
    console.error('Registration settings update failed:', error.message)
    return res.status(500).json({ message: 'Registration settings update failed' })
  }
}

export async function listRegistrationApplications(req, res, deps = {}) {
  const status = ['PENDING', 'APPROVED', 'REJECTED'].includes(req.query?.status)
    ? req.query.status
    : undefined

  try {
    const listApplications = deps.listApplications || listUniversityApplicationsFromMongo
    const applications = await listApplications(status)
    return res.json({
      applications: applications.map((application) => serializeRegistrationUser(application)),
    })
  } catch (error) {
    console.error('Failed to load university applications:', error.message)
    return res.status(500).json({ message: 'University applications could not be loaded' })
  }
}

export async function reviewRegistrationApplication(req, res, deps = {}) {
  const reviewStatus = req.body?.reviewStatus
  const reason = String(req.body?.reason || '').trim()

  if (!['APPROVED', 'REJECTED'].includes(reviewStatus)) {
    return res.status(400).json({ message: 'reviewStatus must be APPROVED or REJECTED.' })
  }

  if (reviewStatus === 'REJECTED' && !reason) {
    return res.status(400).json({ message: 'A rejection reason is required.' })
  }

  try {
    const reviewApplication = deps.reviewApplication || reviewUniversityApplicationInMongo
    const application = await reviewApplication(req.params.id, reviewStatus, {
      rejectionReason: reviewStatus === 'REJECTED' ? reason : '',
      reviewedAt: new Date(),
      reviewedBy: req.user.id,
    })

    if (!application) {
      return res.status(404).json({ message: 'University application not found' })
    }

    const createAudit = deps.createAudit || createRegistrationAuditInMongo
    await createAudit({
      action: reviewStatus === 'APPROVED'
        ? 'APPLICATION_APPROVED'
        : 'APPLICATION_REJECTED',
      adminId: req.user.id,
      targetUserId: application.id,
      details: {
        reviewStatus,
        reason: reviewStatus === 'REJECTED' ? reason : '',
      },
    })

    return res.json({
      message: reviewStatus === 'APPROVED'
        ? 'University identity application approved.'
        : 'University identity application rejected.',
      application: serializeRegistrationUser(application),
    })
  } catch (error) {
    console.error('University application review failed:', error.message)
    return res.status(500).json({ message: 'University application review failed' })
  }
}

export async function listRegistrationAudit(req, res, deps = {}) {
  try {
    const listAudit = deps.listAudit || listRegistrationAuditFromMongo
    const audit = await listAudit(req.query?.limit)
    return res.json({ audit })
  } catch (error) {
    console.error('Registration audit retrieval failed:', error.message)
    return res.status(500).json({ message: 'Registration audit could not be loaded' })
  }
}
