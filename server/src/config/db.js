import mongoose from 'mongoose';

let listenersRegistered = false;

function hasDatabaseInUri(uri) {
  const withoutQuery = uri.split('?')[0];
  const afterHost = withoutQuery.replace(/^mongodb(\+srv)?:\/\/[^/]+/, '');
  return afterHost.length > 1;
}

export async function connectDB(uri, { dbName = 'helpdesk' } = {}) {
  if (!uri) throw new Error('MONGODB_URI is not configured.');

  mongoose.set('strictQuery', true);

  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on('error', (err) => {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[MongoDB] Connection error:', err.message);
      }
    });
    mongoose.connection.on('disconnected', () => {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[MongoDB] Disconnected from cluster.');
      }
    });
  }

  const options = {
    maxPoolSize: 20,
    minPoolSize: 2,
    maxIdleTimeMS: 60000,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    compressors: ['zlib'],
    autoIndex: true,
  };

  if (!hasDatabaseInUri(uri) && dbName) {
    options.dbName = dbName;
  }

  return mongoose.connect(uri, options);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
