import mongoose from 'mongoose'

import { resolveMongoUri } from '../config/mongodb.js'

const suspiciousPatterns = [
  /test/i,
  /sample/i,
  /demo/i,
  /page post from admin verification/i,
  /faculty of computer science/i,
]

function isTestPost(post) {
  const text = `${post?.content || ''} ${post?.username || ''}`.toLowerCase()
  return suspiciousPatterns.some((pattern) => pattern.test(text))
}

async function main() {
  await mongoose.connect(resolveMongoUri(), {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  })

  const db = mongoose.connection.db
  const postsCollection = db.collection('socialposts')
  const allPosts = await postsCollection.find({}).toArray()
  const deleteIds = allPosts.filter(isTestPost).map((post) => post.id)

  if (deleteIds.length > 0) {
    await postsCollection.deleteMany({ id: { $in: deleteIds } })
  }

  console.log('Mongo deleted test/demo posts:', deleteIds.length)

  const remainingPosts = await postsCollection.countDocuments()
  console.log('Mongo remaining posts:', remainingPosts)

  await mongoose.disconnect()
}

main().catch((error) => {
  console.error('Failed to remove test posts:', error)
  process.exit(1)
})
