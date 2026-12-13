import { connectMongoDB, disconnectMongoDB } from '../config/mongodb.js'
import {
  ensureRegistrationPersistenceIndexes,
  getRegistrationSettingsFromMongo,
} from '../utils/registrationPersistence.js'
import { backfillRegistrationReviewFields } from '../utils/userPersistence.js'

async function migrateRegistrationReview() {
  await connectMongoDB()

  const [userBackfill, settings] = await Promise.all([
    backfillRegistrationReviewFields(),
    getRegistrationSettingsFromMongo(),
  ])

  await ensureRegistrationPersistenceIndexes()

  console.log('Registration review migration completed.')
  console.log(JSON.stringify({
    userBackfill,
    settings: {
      method1Enabled: settings.method1Enabled === true,
      method2Enabled: settings.method2Enabled === true,
    },
  }, null, 2))
}

migrateRegistrationReview()
  .catch((error) => {
    console.error('Registration review migration failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await disconnectMongoDB()
  })
