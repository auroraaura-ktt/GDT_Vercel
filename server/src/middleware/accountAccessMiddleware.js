import { getUserFromMongo } from '../utils/userPersistence.js'

export function resolveAccountAccess(user) {
  return {
    accountStatus: user?.accountStatus || 'ACTIVE',
    reviewStatus: user?.reviewStatus || 'APPROVED',
    suspended: Boolean(user?.suspended),
  }
}

async function loadAccount(req, res, getUser = getUserFromMongo) {
  try {
    const user = await getUser(req.user.id)

    if (!user) {
      res.status(401).json({ message: 'Account not found' })
      return null
    }

    req.account = user
    return user
  } catch (error) {
    console.error('Failed to resolve account access:', error.message)
    res.status(503).json({ message: 'Account access could not be verified' })
    return null
  }
}

export async function requireAccountReadAccess(req, res, next, deps = {}) {
  const user = await loadAccount(req, res, deps.getUser)
  if (!user) return

  const access = resolveAccountAccess(user)
  if (access.suspended || access.accountStatus === 'SUSPENDED') {
    return res.status(403).json({ message: 'This account has been suspended.' })
  }

  if (access.reviewStatus === 'REJECTED') {
    return res.status(403).json({
      message: 'Your university identity application was rejected.',
      reviewStatus: 'REJECTED',
    })
  }

  return next()
}

export async function requireApprovedAccount(req, res, next, deps = {}) {
  const user = await loadAccount(req, res, deps.getUser)
  if (!user) return

  const access = resolveAccountAccess(user)
  if (access.suspended || access.accountStatus === 'SUSPENDED') {
    return res.status(403).json({ message: 'This account has been suspended.' })
  }

  if (user.role === 'admin') {
    return next()
  }

  if (access.reviewStatus === 'PENDING') {
    return res.status(403).json({
      message: 'Your university identity application is still under review.',
      reviewStatus: 'PENDING',
    })
  }

  if (access.reviewStatus === 'REJECTED') {
    return res.status(403).json({
      message: 'Your university identity application was rejected.',
      reviewStatus: 'REJECTED',
    })
  }

  return next()
}
