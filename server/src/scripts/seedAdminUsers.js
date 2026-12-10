import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { connectMongoDB } from '../config/mongodb.js'
import { getUserFromMongo, persistUserToMongo } from '../utils/userPersistence.js'

const adminAccounts = [
  { email: 'kyaw_thein_tun@miitverse.com', username: 'MiitVerse_ktt' },
  { email: 'shine_wunna_tun@miitverse.com', username: 'MiitVerse_swt' },
  { email: 'kyaw_lin@miitverse.com', username: 'MiitVerse_kl' },
  { email: 'minn_khant@miitverse.com', username: 'MiitVerse_mk' },
]

export const defaultPassword = 'Admin123456'

export function buildPassword(account) {
  return (account?.username || '').trim() || process.env.ADMIN_SEED_PASSWORD || defaultPassword
}

async function main() {
  const connection = await connectMongoDB()
  if (!connection) {
    throw new Error('MongoDB is unavailable; admins were not seeded.')
  }

  for (const account of adminAccounts) {
    const existingUser = await getUserFromMongo(account.email)
    const passwordHash = await bcrypt.hash(buildPassword(account), 10)
    const userData = {
      id: existingUser?.id || randomUUID(),
      username: account.username,
      email: account.email,
      passwordHash,
      role: 'admin',
      verified: true,
      createdAt: new Date().toISOString(),
    }

    await persistUserToMongo(userData)
    console.log(`${account.email} -> admin seeded in MongoDB`)
  }
}

const isDirectScriptExecution = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]

if (isDirectScriptExecution) {
  main().catch((error) => {
    console.error('Failed to seed admin users:', error.message)
    process.exit(1)
  })
}
