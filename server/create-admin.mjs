import { db, hashPassword, initSchema } from './db.mjs';
import path from 'node:path';

const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
const name = String(process.env.ADMIN_NAME || 'CSU Accreditation Admin').trim();
const phone = String(process.env.ADMIN_PHONE || '').trim();

try {
  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.CSU_DATA_DIR ||
      !process.env.CSU_UPLOADS_DIR ||
      !path.isAbsolute(process.env.CSU_DATA_DIR) ||
      !path.isAbsolute(process.env.CSU_UPLOADS_DIR))
  ) {
    throw new Error('Production admin provisioning requires absolute persistent CSU_DATA_DIR and CSU_UPLOADS_DIR paths.');
  }
  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  }

  initSchema();
  const existing = db.prepare('SELECT id, role, is_demo FROM users WHERE email = ?').get(email);
  if (existing?.is_demo) {
    throw new Error('Use a new CSU admin email; demo accounts cannot be promoted.');
  }
  if (existing && existing.role !== 'admin') {
    throw new Error('That email is already assigned to a non-admin account.');
  }

  const passwordHash = hashPassword(password);
  if (existing) {
    db.prepare(
      'UPDATE users SET name = ?, password_hash = ?, phone = ?, is_demo = 0 WHERE id = ?'
    ).run(name, passwordHash, phone, existing.id);
  } else {
    db.prepare(
      `INSERT INTO users (name, email, password_hash, role, phone, is_demo, created_at)
       VALUES (?, ?, ?, 'admin', ?, 0, ?)`
    ).run(name, email, passwordHash, phone, new Date().toISOString());
  }
  console.log(`CSU admin account provisioned for ${email}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Failed to provision admin account.');
  process.exitCode = 1;
} finally {
  db.close();
}
