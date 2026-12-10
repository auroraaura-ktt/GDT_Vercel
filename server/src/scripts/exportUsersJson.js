import { updateUsersJson } from '../utils/exportUsers.js'

updateUsersJson().catch((error) => {
  console.error('Failed to export users:', error.message)
  process.exitCode = 1
})
