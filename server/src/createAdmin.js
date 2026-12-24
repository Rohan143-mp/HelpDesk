import { connectDB, disconnectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { User } from './models/User.js';

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx === -1 ? '' : (process.argv[idx + 1] || '').trim();
}

async function run() {
  const name = getArg('--name');
  const email = getArg('--email').toLowerCase();
  const password = getArg('--password');

  if (!name || !email || !password) {
    console.error(
      'Usage: npm run create-admin -- --name "Full Name" --email "admin@yourdomain.com" --password "StrongPassword"'
    );
    process.exit(1);
  }
  if (password.length < 6) {
    console.error('Password must be at least 6 characters.');
    process.exit(1);
  }

  try {
    validateEnv({ requireMongo: true });
    await connectDB(env.mongoUri, { dbName: env.mongoDbName });

    const existing = await User.findOne({ email });
    if (existing) {
      Object.assign(existing, { name, role: 'admin', isActive: true, password });
      await existing.save();
      console.log(`Updated existing account "${email}" to admin in database "${env.mongoDbName}".`);
    } else {
      await User.create({ name, email, password, role: 'admin', isActive: true });
      console.log(`Created admin account "${email}" in database "${env.mongoDbName}".`);
    }

    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('Failed to create admin:', err.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
}

run();
