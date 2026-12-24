import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';

async function startServer() {
  try {
    validateEnv({ requireMongo: true });
    await connectDB(env.mongoUri, { dbName: env.mongoDbName });
    console.log(`MongoDB Atlas connected (database: ${env.mongoDbName}).`);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`HelpDesk API server running on http://localhost:${env.port} (${env.nodeEnv})`);
    });

    const shutdown = (signal) => {
      console.log(`${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
