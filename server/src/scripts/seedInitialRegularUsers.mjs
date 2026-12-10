import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'

import { connectMongoDB } from '../config/mongodb.js'
import { getUserFromMongo, persistUserToMongo } from '../utils/userPersistence.js'

const accounts = [
  { username: 'alice', email: 'alice@miit.edu.mm', password: 'alice' },
  { username: 'bob', email: 'bob@miit.edu.mm', password: 'bob' },
  { username: 'charlie', email: 'charlie@miit.edu.mm', password: 'charlie' },
  { username: 'diana', email: 'diana@miit.edu.mm', password: 'diana' },
]

async function main() {
  const connection = await connectMongoDB()
  if (!connection) {
    throw new Error('MongoDB is unavailable; users were not seeded.')
  }

  for (const account of accounts) {
    const existingUser = await getUserFromMongo(account.email)
    const passwordHash = await bcrypt.hash(account.password, 10)
    const data = {
      id: existingUser?.id || randomUUID(),
      username: account.username,
      email: account.email.toLowerCase(),
      passwordHash,
      role: 'user',
      verified: true,
      createdAt: new Date().toISOString(),
      suspended: false,
    }

    await persistUserToMongo(data)
    console.log(`${account.email} -> regular user seeded in MongoDB`)
  }

  const count = await mongoose.connection.db.collection('users').countDocuments({ role: 'user' })
  console.log('Regular user count:', count)
}

main().catch((error) => {
  console.error('Failed to seed initial regular users:', error)
  process.exit(1)
})
