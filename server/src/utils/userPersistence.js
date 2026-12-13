import mongoose from 'mongoose'

const mongoUserSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    username: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    avatarUrl: {
      type: String,
      default: '',
    },
    role: { type: String, default: 'user' },
    suspended: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
    fullName: { type: String, default: '' },
    studentId: { type: String, sparse: true, unique: true },
    accountStatus: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    reviewStatus: {
      type: String,
      enum: ['APPROVED', 'PENDING', 'REJECTED'],
      default: 'APPROVED',
    },
    registrationMethod: {
      type: String,
      enum: ['OTP', 'UNIVERSITY_APPROVAL'],
      default: 'OTP',
    },
    rejectionReason: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    source: { type: String, default: 'mongo' },
  },
  { timestamps: true }
)

const UserModel = mongoose.models.User || mongoose.model('User', mongoUserSchema)

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function writeUserToMongo(userData = {}) {
  const normalizedEmail = typeof userData.email === 'string' ? userData.email.trim().toLowerCase() : ''
  const normalizedUsername = typeof userData.username === 'string' ? userData.username.trim() : ''

  const update = {
    $set: {
      source: userData.source || 'mongo',
    },
  }

  if (userData.id) {
    update.$set.id = userData.id
  }

  if (normalizedUsername) {
    update.$set.username = normalizedUsername
  }

  if (normalizedEmail) {
    update.$set.email = normalizedEmail
  }

  if (userData.passwordHash) {
    update.$set.passwordHash = userData.passwordHash
  }

  if (userData.role) {
    update.$set.role = userData.role
  }

  if (typeof userData.avatarUrl === 'string') {
    update.$set.avatarUrl = userData.avatarUrl
  }

  if (typeof userData.verified === 'boolean') {
    update.$set.verified = userData.verified
  }

  if (typeof userData.suspended === 'boolean') {
    update.$set.suspended = userData.suspended
  }

  if (typeof userData.fullName === 'string') {
    update.$set.fullName = userData.fullName
  }

  if (typeof userData.studentId === 'string') {
    update.$set.studentId = userData.studentId
  }

  if (userData.accountStatus) {
    update.$set.accountStatus = userData.accountStatus
  }

  if (userData.reviewStatus) {
    update.$set.reviewStatus = userData.reviewStatus
  }

  if (userData.registrationMethod) {
    update.$set.registrationMethod = userData.registrationMethod
  }


  if (typeof userData.rejectionReason === 'string') {
    update.$set.rejectionReason = userData.rejectionReason
  }

  if (userData.reviewedAt) {
    update.$set.reviewedAt = userData.reviewedAt
  }

  if (typeof userData.reviewedBy === 'string') {
    update.$set.reviewedBy = userData.reviewedBy
  }

  if (userData.createdAt) {
    update.$set.createdAt = userData.createdAt
  }

  const query = userData.id
    ? {
        $or: [
          { id: userData.id },
          ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
        ],
      }
    : normalizedEmail
      ? { email: normalizedEmail }
      : {}

  return UserModel.findOneAndUpdate(query, update, {
    upsert: true,
    returnDocument: 'after',
    setDefaultsOnInsert: true,
  }).lean()
}

export async function getUserFromMongo(identifier) {
  const normalized = typeof identifier === 'string' ? identifier.trim() : ''

  if (!normalized) {
    return null
  }

  return UserModel.findOne({
    $or: [
      { id: normalized },
      { email: normalized.toLowerCase() },
      { username: { $regex: `^${escapeRegExp(normalized)}$`, $options: 'i' } },
      { studentId: normalized },
    ],
  }).lean()
}

export async function listUsersFromMongo() {
  return UserModel.find({}).sort({ createdAt: -1 }).lean()
}

export async function listNonPageUsersFromMongo() {
  return UserModel.find({ role: { $ne: 'page' } }).sort({ createdAt: -1 }).lean()
}

export async function getUserByStudentId(studentId) {
  const normalized = typeof studentId === 'string' ? studentId.trim() : ''
  if (!normalized) return null
  return UserModel.findOne({ studentId: normalized }).lean()
}


export async function listUniversityApplicationsFromMongo(status) {
  const query = { registrationMethod: 'UNIVERSITY_APPROVAL' }
  if (status) {
    query.reviewStatus = status
  }

  return UserModel.find(query).sort({ createdAt: -1 }).lean()
}

export async function reviewUniversityApplicationInMongo(userId, reviewStatus, fields = {}) {
  return UserModel.findOneAndUpdate(
    { id: String(userId), registrationMethod: 'UNIVERSITY_APPROVAL' },
    {
      $set: {
        reviewStatus,
        rejectionReason: fields.rejectionReason || '',
        reviewedAt: fields.reviewedAt || new Date(),
        reviewedBy: fields.reviewedBy || '',
      },
    },
    { returnDocument: 'after' }
  ).lean()
}

export async function listPageUsersFromMongo() {
  return UserModel.find({ role: 'page' }).sort({ createdAt: -1 }).lean()
}

export async function backfillRegistrationReviewFields() {
  const [accountStatus, reviewStatus, registrationMethod] = await Promise.all([
    UserModel.updateMany(
      { accountStatus: { $exists: false } },
      { $set: { accountStatus: 'ACTIVE' } }
    ),
    UserModel.updateMany(
      { reviewStatus: { $exists: false } },
      { $set: { reviewStatus: 'APPROVED' } }
    ),
    UserModel.updateMany(
      { registrationMethod: { $exists: false } },
      { $set: { registrationMethod: 'OTP' } }
    ),
  ])

  await UserModel.createIndexes()

  return {
    accountStatusModified: accountStatus.modifiedCount,
    reviewStatusModified: reviewStatus.modifiedCount,
    registrationMethodModified: registrationMethod.modifiedCount,
  }
}

export async function updateUserInMongo(userId, fields = {}) {
  return UserModel.findOneAndUpdate(
    { id: String(userId) },
    { $set: fields },
    { returnDocument: 'after' }
  ).lean()
}

export async function deleteUserFromMongo(userId) {
  return UserModel.findOneAndDelete({ id: String(userId) }).lean()
}

export async function setUserVerifiedInMongo(userId, verified) {
  const updated = await UserModel.findOneAndUpdate(
    { id: String(userId) },
    { $set: { verified: Boolean(verified) } },
    { returnDocument: 'after' }
  ).lean()
  return updated
}

// Resolve the set of account ids that currently carry the blue mark. This is
// derived from the account records at read time (never stored on posts) so the
// feed can show verification for past, current, and future posts of an account.
export async function listVerifiedUserIds() {
  const verified = new Set()
  const users = await UserModel.find({ verified: true }).select({ id: 1 }).lean()
  for (const user of users || []) {
    if (user?.id !== undefined && user?.id !== null) {
      verified.add(String(user.id))
    }
  }

  return verified
}

export async function setUserSuspensionInMongo(userId, suspended) {
  return UserModel.findOneAndUpdate(
    { id: String(userId) },
    {
      $set: {
        suspended: Boolean(suspended),
        accountStatus: suspended ? 'SUSPENDED' : 'ACTIVE',
      },
    },
    { returnDocument: 'after' }
  ).lean()
}

export async function persistUserToMongo(userData = {}, deps = {}) {
  if (!userData.id && !userData.email) {
    throw new Error('User id or email is required for MongoDB persistence.')
  }

  const mongoWriter = deps.mongoWriter || writeUserToMongo
  const user = await mongoWriter(userData)
  if (!user) {
    throw new Error('MongoDB did not return the persisted user.')
  }
  return user
}
