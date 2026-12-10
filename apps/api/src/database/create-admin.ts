import * as bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { Role, User } from './entities';

/** Usage: ADMIN_EMAIL=you@x.com ADMIN_PASSWORD='long password' node dist/database/create-admin.js */
async function run() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters)');
  await dataSource.initialize();
  await dataSource.getRepository(User).save({ name: 'Admin', email, role: Role.ADMIN, passwordHash: await bcrypt.hash(password, 12) });
  console.log(`Admin ${email} created`);
  await dataSource.destroy();
}

run().catch((e) => { console.error(e.message); process.exit(1); });
