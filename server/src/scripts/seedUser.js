import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'

import { connectMongoDB, disconnectMongoDB } from '../config/mongodb.js'
import { getUserFromMongo, persistUserToMongo } from '../utils/userPersistence.js'

const args = process.argv.slice(2)

function readArg(name) {
  const prefix = `--${name}=`
  const value = args.find((entry) => entry.startsWith(prefix))
  return value ? value.slice(prefix.length) : ''
}

const isGuest = args.includes('--guest')
const email = isGuest ? 'guest@miit.edu.mm' : readArg('email') || 'mgkyaw1904@gmail.com'
const username = isGuest ? 'guest' : readArg('username') || email.split('@')[0]
const password = isGuest ? 'guest' : readArg('password') || 'Admin123456'
const role = isGuest ? 'user' : readArg('role') || 'admin'
const count = Number(readArg('count') || '1')

if (!['admin', 'moderator', 'user'].includes(role)) {
  console.error('Role must be one of: user, moderator, admin')
  process.exit(1)
}

if (!Number.isInteger(count) || count < 1) {
  console.error('Count must be a positive integer')
  process.exit(1)
}

async function seedUser(seedEmail, seedUsername, seedPassword, seedRole) {
  const existingUser = await getUserFromMongo(seedEmail)
  const user = await persistUserToMongo({
    id: existingUser?.id || randomUUID(),
    email: seedEmail,
    username: seedUsername,
    passwordHash: await bcrypt.hash(seedPassword, 10),
    role: seedRole,
    verified: true,
    createdAt: new Date().toISOString(),
  })

  return user
}

async function main() {
  try {
    const connection = await connectMongoDB()
    if (!connection || mongoose.connection.readyState !== 1) {
      throw new Error('MongoDB is unavailable; user was not seeded.')
    }

    if (count === 1) {
      const user = await seedUser(email, username, password, role)
      console.log(`Seeded user ${user.email || email} as role ${role}`)
      console.log(`Username: ${user.username || username}`)
      console.log(`Password: ${password}`)
      return
    }

    const generatedUsers = []
    for (let index = 1; index <= count; index += 1) {
      const paddedIndex = String(index).padStart(3, '0')
      generatedUsers.push({
        email: `sampleuser${paddedIndex}@miit.edu.mm`,
        username: `sampleuser${paddedIndex}`,
      })
    }

    for (const userData of generatedUsers) {
      await seedUser(userData.email, userData.username, 'Sample123!', 'user')
    }

    console.log(`Seeded ${generatedUsers.length} sample users into MongoDB.`)
    console.log('Example emails:')
    generatedUsers.slice(0, 5).forEach((userData) => {
      console.log(`- ${userData.email}`)
    })
    if (generatedUsers.length > 5) {
      console.log(`...and ${generatedUsers.length - 5} more.`)
    }
  } catch (error) {
    console.error('Failed to seed user:', error.message)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await disconnectMongoDB()
    }
  }
}

main()
