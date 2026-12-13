import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'

const registrationSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    method1Enabled: { type: Boolean, default: true },
    method2Enabled: { type: Boolean, default: false },
    allowedEmailDomain: { type: String, default: '@miit.edu.mm' },
    allowAllDomains: { type: Boolean, default: false },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: false }
)

const registrationAuditSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    action: { type: String, required: true },
    adminId: { type: String, default: '' },
    targetUserId: { type: String, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
)

const RegistrationSettingsModel =
  mongoose.models.RegistrationSettings ||
  mongoose.model('RegistrationSettings', registrationSettingsSchema)

const RegistrationAuditModel =
  mongoose.models.RegistrationAudit ||
  mongoose.model('RegistrationAudit', registrationAuditSchema)

export async function getRegistrationSettingsFromMongo() {
  const settings = await RegistrationSettingsModel.findOneAndUpdate(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global',
        method1Enabled: true,
        method2Enabled: false,
        allowedEmailDomain: '@miit.edu.mm',
        allowAllDomains: false,
        updatedAt: new Date(),
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    }
  ).lean()

  const missingFields = {}
  if (!settings?.allowedEmailDomain) {
    missingFields.allowedEmailDomain = '@miit.edu.mm'
  }
  if (typeof settings?.allowAllDomains !== 'boolean') {
    missingFields.allowAllDomains = false
  }

  if (Object.keys(missingFields).length > 0) {
    return RegistrationSettingsModel.findOneAndUpdate(
      { key: 'global' },
      { $set: missingFields },
      { returnDocument: 'after' }
    ).lean()
  }

  return settings
}

export async function updateRegistrationSettingsInMongo(fields = {}, adminId = '') {
  const update = {
    $set: {
      updatedAt: new Date(),
      updatedBy: String(adminId || ''),
    },
  }

  if (typeof fields.method1Enabled === 'boolean') {
    update.$set.method1Enabled = fields.method1Enabled
  }

  if (typeof fields.method2Enabled === 'boolean') {
    update.$set.method2Enabled = fields.method2Enabled
  }

  if (typeof fields.allowedEmailDomain === 'string') {
    update.$set.allowedEmailDomain = fields.allowedEmailDomain
  }

  if (typeof fields.allowAllDomains === 'boolean') {
    update.$set.allowAllDomains = fields.allowAllDomains
  }


  return RegistrationSettingsModel.findOneAndUpdate(
    { key: 'global' },
    update,
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    }
  ).lean()
}

export async function createRegistrationAuditInMongo(audit = {}) {
  const record = await RegistrationAuditModel.create({
    id: audit.id || randomUUID(),
    action: audit.action,
    adminId: audit.adminId || '',
    targetUserId: audit.targetUserId || '',
    details: audit.details || {},
    createdAt: audit.createdAt || new Date(),
  })

  return record.toObject()
}

export async function listRegistrationAuditFromMongo(limit = 100) {
  return RegistrationAuditModel.find({})
    .sort({ createdAt: -1 })
    .limit(Math.min(250, Math.max(1, Number(limit) || 100)))
    .lean()
}

export async function ensureRegistrationPersistenceIndexes() {
  await Promise.all([
    RegistrationSettingsModel.createIndexes(),
    RegistrationAuditModel.createIndexes(),
  ])
}
