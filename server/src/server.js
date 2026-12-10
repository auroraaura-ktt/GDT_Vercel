import 'dotenv/config';

import app from './app.js';
import { connectMongoDB, disconnectMongoDB } from './config/mongodb.js';
import { env } from './config/env.js';
import { verifyEmailConnection } from './utils/emailService.js';

let server;

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
    console.log('HTTP server closed');
  }
  try {
    await disconnectMongoDB();
    console.log('MongoDB connection closed');
  } catch (err) {
    console.error('Error closing MongoDB:', err.message);
  }
  process.exit(0);
}

async function start() {
  // Bind the HTTP listener FIRST so the backend port is never unreachable during a
  // nodemon restart. The slow database/email initialization (below runs in the background)
  // and no longer blocks the server from accepting requests. Requests that need a not-yet-ready
  // store get a normal HTTP error instead of the connection refused/reset that happened while
  // the port was not yet listening.

  try {
    server = app.listen(env.port, '0.0.0.0', () => {
      console.log(`✓ Server running on http://0.0.0.0:${env.port}`);
      console.log('✓ Ready to handle registrationsand email verifications');
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err);
  });
  process.on('uncaughtException', async (err) => {
    await disconnectMongoDB();
    console.error('Uncaught Exception:', err);
    await shutdown('uncaughtException');
  });

  // Kick off DB + email initialization in the background (non-blocking)。
  void runStartupTasks().catch((error) => {
    console.error('Startup initialization failed:', error.message);
  });
}

async function runStartupTasks() {
  try {
    console.log('Connecting to MongoDB...');
    await connectMongoDB();
  } catch (err) {
    console.warn('⚠ MongoDB connection failed:', err.message);
  }

  // Verify email service is working
  console.log('Verifying email service...');
  const emailConnected = await verifyEmailConnection();
  if (emailConnected) {
    console.log('✓ Email service verified and ready');
  } else {
    console.warn('⚠ Email service may have issues - verification failed');
  }

}

start();