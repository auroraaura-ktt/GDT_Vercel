import fs from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'

import { connectMongoDB, disconnectMongoDB } from '../config/mongodb.js'
import { listUsersFromMongo } from './userPersistence.js'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const serverRoot = resolve(scriptDirectory, '..', '..')
const outputPath = resolve(serverRoot, 'users.json')

export async function updateUsersJson() {
  let connected = false

  try {
    const connection = await connectMongoDB()
    connected = Boolean(connection && mongoose.connection.readyState === 1)
    if (!connected) {
      throw new Error('MongoDB is unavailable; users.json was not updated.')
    }

    const records = await listUsersFromMongo()
    const users = records.map((user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    }))

    await fs.writeFile(outputPath, JSON.stringify({ users }, null, 2), 'utf8')
    console.log(`[updateUsersJson] Updated users.json with ${users.length} MongoDB users`)
  } finally {
    if (connected) {
      await disconnectMongoDB()
    }
  }
}
