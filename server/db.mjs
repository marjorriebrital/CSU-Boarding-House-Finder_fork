import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(process.env.CSU_DATA_DIR || path.join(__dirname, 'data'));
export const uploadsDir = path.resolve(process.env.CSU_UPLOADS_DIR || path.join(__dirname, 'uploads'));
export const publicPhotosDir = path.join(uploadsDir, 'photos');
export const privateDocsDir = path.join(uploadsDir, 'private');

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(publicPhotosDir, { recursive: true });
fs.mkdirSync(privateDocsDir, { recursive: true });

const dbPath = path.join(dataDir, 'csu_bh_finder.sqlite');
export const db = new DatabaseSync(dbPath);

// Caraga State University (Main Campus, Ampayon, Butuan City)
export const CSU_COORDS = {
  lat: 8.9565,
  lng: 125.5964,
};

export function computeDistanceMeters(lat1, lng1, lat2 = CSU_COORDS.lat, lng2 = CSU_COORDS.lng) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(50, Math.round(R * c));
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, hash] = storedHash.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const hashBuf = Buffer.from(hash, 'hex');
  if (derived.length !== hashBuf.length) return false;
  return crypto.timingSafeEqual(derived, hashBuf);
}

export function initSchema() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'admin', 'student')),
      phone TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS boarding_houses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      address TEXT NOT NULL,
      landmark TEXT DEFAULT '',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      distance_meters INTEGER NOT NULL,
      accredited INTEGER NOT NULL DEFAULT 0,
      accreditation_ref TEXT DEFAULT '',
      accreditation_valid_until TEXT DEFAULT '',
      accreditation_status TEXT NOT NULL DEFAULT 'Submitted',
      inspection_date TEXT DEFAULT '',
      admin_notes TEXT DEFAULT '',
      min_price INTEGER NOT NULL,
      max_price INTEGER NOT NULL,
      rooms_open INTEGER NOT NULL DEFAULT 1,
      availability_label TEXT NOT NULL DEFAULT '1 room open',
      room_types_json TEXT NOT NULL,
      inclusions_json TEXT NOT NULL,
      house_rules TEXT NOT NULL,
      owner_note TEXT NOT NULL,
      house_type TEXT NOT NULL DEFAULT 'Any',
      vibe TEXT NOT NULL DEFAULT 'Calm',
      curfew TEXT NOT NULL DEFAULT '10:00 PM',
      photos_json TEXT NOT NULL,
      docs_json TEXT NOT NULL DEFAULT '[]',
      icon_variant INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      is_demo INTEGER NOT NULL DEFAULT 0,
      last_updated TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accreditation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      house_id INTEGER NOT NULL REFERENCES boarding_houses(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      reviewer_name TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      house_id INTEGER NOT NULL REFERENCES boarding_houses(id) ON DELETE CASCADE,
      student_name TEXT NOT NULL,
      student_program TEXT DEFAULT 'CSU Student',
      tag TEXT DEFAULT 'Student',
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS problem_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      house_id INTEGER NOT NULL REFERENCES boarding_houses(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      reporter_name TEXT DEFAULT 'CSU Student',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );
  `);

  const userColumns = db.prepare('PRAGMA table_info(users)').all();
  if (!userColumns.some((column) => column.name === 'is_demo')) {
    db.exec('ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0');
  }
  const houseColumns = db.prepare('PRAGMA table_info(boarding_houses)').all();
  if (!houseColumns.some((column) => column.name === 'is_demo')) {
    db.exec('ALTER TABLE boarding_houses ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0');
  }
}

export function serializeHouse(row) {
  if (!row) return null;
  const safeParse = (str, fallback) => {
    try {
      return JSON.parse(str);
    } catch {
      return fallback;
    }
  };

  return {
    id: row.id,
    ownerId: row.owner_id,
    isDemo: Boolean(row.is_demo),
    name: row.name,
    ownerName: row.owner_name,
    contactNumber: row.contact_number,
    address: row.address,
    landmark: row.landmark,
    lat: row.lat,
    lng: row.lng,
    distanceMeters: row.distance_meters,
    accredited: Boolean(row.accredited),
    accreditationRef: row.accreditation_ref,
    accreditationValidUntil: row.accreditation_valid_until,
    accreditationStatus: row.accreditation_status,
    inspectionDate: row.inspection_date,
    adminNotes: row.admin_notes,
    minPrice: row.min_price,
    maxPrice: row.max_price,
    roomsOpen: row.rooms_open,
    availabilityLabel: row.availability_label,
    roomTypes: safeParse(row.room_types_json, []),
    inclusions: safeParse(row.inclusions_json, []),
    houseRules: row.house_rules,
    ownerNote: row.owner_note,
    houseType: row.house_type,
    vibe: row.vibe,
    curfew: row.curfew,
    photos: safeParse(row.photos_json, []),
    docs: safeParse(row.docs_json, []),
    iconVariant: row.icon_variant,
    status: row.status,
    lastUpdated: row.last_updated,
    createdAt: row.created_at,
  };
}
