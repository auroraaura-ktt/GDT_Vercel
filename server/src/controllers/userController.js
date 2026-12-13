import bcrypt from 'bcryptjs'
import {
  getUserFromMongo,
  deleteUserFromMongo,
  listNonPageUsersFromMongo,
  persistUserToMongo,
  setUserSuspensionInMongo,
  setUserVerifiedInMongo,
  updateUserInMongo,
} from '../utils/userPersistence.js'
import { setPageVerified } from '../utils/pagePersistence.js'
import { storeImage } from '../utils/imageStore.js'
import { createRegistrationAuditInMongo } from '../utils/registrationPersistence.js'

export async function getCurrentUser(req, res) {
  const user = await getUserFromMongo(req.user.id)
  if (!user) {
    return res.status(404).json({ message: 'User not found' })
  }

  return res.json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      avatarUrl: user.avatarUrl || '',
      verified: Boolean(user.verified),
      fullName: user.fullName || '',
      studentId: user.studentId || '',
      rejectionReason: user.rejectionReason || '',
      accountStatus: user.accountStatus || 'ACTIVE',
      reviewStatus: user.reviewStatus || 'APPROVED',
      registrationMethod: user.registrationMethod || 'OTP',
    },
  })
}

export async function updateCurrentUser(req, res) {
  const { username } = req.body || {}
  const trimmedUsername = username?.trim()

  if (!trimmedUsername) {
    return res.status(400).json({ message: 'username is required' })
  }

  const currentUser = await getUserFromMongo(req.user.id)
  if (!currentUser) {
    return res.status(404).json({ message: 'User not found' })
  }

  const existingUser = await getUserFromMongo(trimmedUsername)
  if (existingUser && String(existingUser.id) !== String(currentUser.id)) {
    return res.status(409).json({ message: 'Username is already taken' })
  }

  const user = await updateUserInMongo(req.user.id, { username: trimmedUsername })
  if (!user) {
    return res.status(404).json({ message: 'User not found' })
  }

  return res.json({
    message: 'Profile updated successfully',
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      avatarUrl: user.avatarUrl || '',
      accountStatus: user.accountStatus || 'ACTIVE',
      reviewStatus: user.reviewStatus || 'APPROVED',
      registrationMethod: user.registrationMethod || 'OTP',
    },
  })
}

export async function updateCurrentAvatar(req, res) {
  if (!req.file) {
    return res.status(400).json({
      message: 'No profile photo provided',
    })
  }

  const allowedTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ])

  if (!allowedTypes.has(req.file.mimetype)) {
    return res.status(400).json({
      message: 'Only JPG, PNG, WEBP and GIF images are allowed',
    })
  }

  try {
    const extensionMap = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    }

    const extension = extensionMap[req.file.mimetype] || 'jpg'
    const fileName = `avatar-${req.user.id}-${Date.now()}.${extension}`

    await storeImage(req.file.buffer, fileName, req.file.mimetype)

    const avatarUrl = `/api/social/uploads/${fileName}`
    const mongoUser = await getUserFromMongo(req.user.id)

    if (!mongoUser) {
      return res.status(404).json({ message: 'User not found' })
    }

    const updatedUserData = {
      ...mongoUser,
      avatarUrl,
      accountStatus: mongoUser.accountStatus || 'ACTIVE',
      reviewStatus: mongoUser.reviewStatus || 'APPROVED',
      registrationMethod: mongoUser.registrationMethod || 'OTP',
    }

    await persistUserToMongo(updatedUserData)

    return res.json({
      message: 'Profile photo updated successfully',
      user: {
        id: mongoUser.id,
        username: mongoUser.username,
        email: mongoUser.email,
        role: mongoUser.role,
        createdAt: mongoUser.createdAt,
        avatarUrl,
      },
    })
  } catch (error) {
    console.error('Profile photo upload failed:', error)

    return res.status(500).json({
      message: 'Failed to update profile photo',
    })
  }
}

export async function updateCurrentPassword(req, res) {
  const { currentPassword, newPassword } = req.body || {}

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'currentPassword and newPassword are required' })
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ message: 'New password must be at least 8 characters long' })
  }

  const user = await getUserFromMongo(req.user.id)
  if (!user) {
    return res.status(404).json({ message: 'User not found' })
  }

  const isValidPassword = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!isValidPassword) {
    return res.status(401).json({ message: 'Current password is incorrect' })
  }

  const passwordHash = await bcrypt.hash(newPassword, 10)
  const updatedUser = await updateUserInMongo(req.user.id, { passwordHash })
  if (!updatedUser) {
    return res.status(404).json({ message: 'User not found' })
  }

  return res.json({ message: 'Password updated successfully' })
}

export async function listUsers(req, res, deps = {}) {
  const mongoLister = deps.mongoLister || listNonPageUsersFromMongo
  const users = await mongoLister()

  return res.json({
    users: users.map((user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      suspended: Boolean(user.suspended),
      verified: user.verified !== undefined ? Boolean(user.verified) : false,
      fullName: user.fullName || '',
      studentId: user.studentId || '',
      accountStatus: user.accountStatus || 'ACTIVE',
      reviewStatus: user.reviewStatus || 'APPROVED',
      registrationMethod: user.registrationMethod || 'OTP',
      createdAt: user.createdAt,
    })),
  })
}

export async function resetPassword(req, res) {
  const { userId, newPassword } = req.body || {}

  if (!userId || !newPassword) {
    return res.status(400).json({ message: 'userId and newPassword are required' })
  }

  const passwordHash = await bcrypt.hash(newPassword, 10)
  const user = await updateUserInMongo(userId, { passwordHash })
  if (!user) {
    return res.status(404).json({ message: 'User not found' })
  }

  return res.json({
    message: 'Password reset successfully',
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
    },
  })
}

export async function setUserSuspension(req, res) {
  const { suspended } = req.body || {}
  const userId = req.params.id

  if (typeof suspended !== 'boolean') {
    return res.status(400).json({ message: 'suspended must be a boolean' })
  }

  if (userId === req.user.id) {
    return res.status(400).json({ message: 'You cannot suspend your own admin account' })
  }

  const updatedUser = await setUserSuspensionInMongo(userId, suspended)
  if (!updatedUser) {
    return res.status(404).json({ message: 'User not found' })
  }

  try {
    await createRegistrationAuditInMongo({
      action: suspended ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_RESTORED',
      adminId: req.user.id,
      targetUserId: userId,
    })
  } catch (error) {
    console.error('Suspension audit write failed:', error.message)
    return res.status(500).json({ message: 'Account updated, but audit history could not be recorded.' })
  }

  return res.json({
    message: suspended ? 'User suspended successfully' : 'User restored successfully',
    user: {
      id: updatedUser.id,
      username: updatedUser.username,
      email: updatedUser.email,
      role: updatedUser.role,
      suspended: Boolean(updatedUser.suspended),
      accountStatus: updatedUser.accountStatus || 'ACTIVE',
      reviewStatus: updatedUser.reviewStatus || 'APPROVED',
      registrationMethod: updatedUser.registrationMethod || 'OTP',
      createdAt: updatedUser.createdAt,
    },
  })
}

export async function setUserVerified(req, res) {
  const { verified } = req.body || {}
  const userId = req.params.id

  if (typeof verified !== 'boolean') {
    return res.status(400).json({ message: 'verified must be a boolean' })
  }

  const targetUser = await getUserFromMongo(userId)
  if (!targetUser) {
    return res.status(404).json({ message: 'User not found' })
  }

  // Blue mark applies to regular users and page accounts, never to admins.
  if (targetUser.role === 'admin') {
    return res.status(403).json({ message: 'Admin accounts cannot receive a blue mark' })
  }

  const updatedUser = await setUserVerifiedInMongo(userId, verified)
  if (!updatedUser) {
    return res.status(404).json({ message: 'User not found' })
  }
  if (updatedUser.role === 'page') {
    await setPageVerified(userId, verified)
  }

  return res.json({
    message: verified ? 'Blue mark enabled for user' : 'Blue mark disabled for user',
    user: {
      id: updatedUser.id,
      username: updatedUser.username,
      email: updatedUser.email,
      role: updatedUser.role,
      verified: Boolean(updatedUser.verified),
      suspended: Boolean(updatedUser.suspended),
      createdAt: updatedUser.createdAt,
    },
  })
}

export async function deleteUser(req, res, deps = {}) {
  const mongoDeleter = deps.mongoDeleter || deleteUserFromMongo
  const deletedUser = await mongoDeleter(req.params.id)
  if (!deletedUser) {
    return res.status(404).json({ message: 'User not found' })
  }

  return res.json({ message: 'User deleted successfully' })
}
