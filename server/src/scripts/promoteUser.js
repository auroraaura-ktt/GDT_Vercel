import mongoose from 'mongoose'

import { connectMongoDB, disconnectMongoDB } from '../config/mongodb.js'
import { getUserFromMongo, updateUserInMongo } from '../utils/userPersistence.js'

const args = process.argv.slice(2)

function readArg(name) {
  const prefix = `--${name}=`
  const value = args.find((entry) => entry.startsWith(prefix))
  return value ? value.slice(prefix.length) : ''
}

const email = readArg('email')
const id = readArg('id')
const role = readArg('role') || 'admin'

if (!email && !id) {
  console.error('Usage: npm run promote-user -- --email=user@example.com [--role=admin]')
  console.error('   or: npm run promote-user -- --id=user-id [--role=admin]')
  process.exit(1)
}

if (!['admin', 'moderator', 'user'].includes(role)) {
  console.error('Role must be one of: user, moderator, admin')
  process.exit(1)
}

async function main() {
  try {
    const connection = await connectMongoDB()
    if (!connection || mongoose.connection.readyState !== 1) {
      throw new Error('MongoDB is unavailable; user role was not changed.')
    }

    const user = await getUserFromMongo(email || id)
    if (!user) {
      throw new Error('No matching user found.')
    }

    const updatedUser = await updateUserInMongo(user.id, { role })
    if (!updatedUser) {
      throw new Error('User role could not be updated.')
    }

    console.log(`Updated ${updatedUser.email} (${updatedUser.id}) to role: ${role}`)
  } catch (error) {
    console.error('Failed to update user role:', error.message)
    process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await disconnectMongoDB()
    }
  }
}

main()
