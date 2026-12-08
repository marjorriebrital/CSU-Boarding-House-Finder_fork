import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fileTypeFromFile } from 'file-type';
import {
  db,
  initSchema,
  uploadsDir,
  publicPhotosDir,
  privateDocsDir,
  computeDistanceMeters,
  hashPassword,
  verifyPassword,
  serializeHouse,
} from './db.mjs';
import { seedIfEmpty } from './seed.mjs';
import { demoDataEnabled, markLegacyDemoData } from './demo.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');

initSchema();
markLegacyDemoData(db);
const allowDemoData = demoDataEnabled();
if (allowDemoData) seedIfEmpty();
migrateLegacyDocuments(db);

const app = express();
const PORT = process.env.PORT || 3001;

if (process.env.NODE_ENV !== 'production') app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads/photos', express.static(publicPhotosDir));

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    if (!req.secure && req.path !== '/api/health') {
      return res.status(426).json({ error: 'HTTPS is required for production traffic.' });
    }
    next();
  });
}

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

function createUploader(destination, allowedTypes) {
  return multer({
    storage: multer.diskStorage({
      destination: (req, _file, cb) => {
        const directory = typeof destination === 'function' ? destination(req) : destination;
        fs.mkdir(directory, { recursive: true }, (error) => cb(error, directory));
      },
      filename: (_req, file, cb) => {
        cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${MIME_EXTENSIONS[file.mimetype]}`);
      },
    }),
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!allowedTypes.has(file.mimetype)) {
        cb(new Error('Unsupported file type.'));
        return;
      }
      cb(null, true);
    },
  });
}

const photoUpload = createUploader(
  publicPhotosDir,
  new Set(['image/jpeg', 'image/png', 'image/webp'])
);
const documentUpload = createUploader(
  (req) => path.join(privateDocsDir, String(req.user.id)),
  new Set(['application/pdf', 'image/jpeg', 'image/png'])
);

function getAuthUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.phone
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND (? = 1 OR u.is_demo = 0)`
    )
    .get(token, allowDemoData ? 1 : 0);
  return row || null;
}

function requireAuth(req, res, next) {
  const user = getAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  req.user = user;
  next();
}

function requireOwnerOrAdmin(req, res, next) {
  if (req.user.role !== 'owner' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Owner or CSU admin access required.' });
  }
  next();
}

function uploadFiles(uploader, req, res, next) {
  uploader.array('files', 10)(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message || 'File upload failed.' });
    }
    const files = req.files || [];
    Promise.all(
      files.map(async (file) => {
        const detectedType = await fileTypeFromFile(file.path);
        if (!detectedType || detectedType.mime !== file.mimetype) {
          throw new Error('File contents do not match an allowed image or PDF type.');
        }
      })
    ).then(
      () => next(),
      async (validationError) => {
        await Promise.all(
          files.map(async (file) => {
            try {
              await fs.promises.unlink(file.path);
            } catch (cleanupError) {
              console.error(`Failed to remove invalid upload ${file.filename}:`, cleanupError);
            }
          })
        );
        res.status(400).json({
          error: validationError instanceof Error ? validationError.message : 'File validation failed.',
        });
      }
    );
  });
}

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function migrateLegacyDocuments(database) {
  const rows = database.prepare('SELECT id, owner_id, docs_json FROM boarding_houses').all();
  for (const row of rows) {
    if (!row.owner_id) continue;
    const docs = parseJsonArray(row.docs_json);
    let changed = false;
    for (const doc of docs) {
      const match = /^\/uploads\/(\d+-[a-f0-9]{12}\.(?:pdf|jpe?g|png))$/i.exec(doc.url || '');
      if (!match) continue;
      const filename = match[1];
      const oldPath = path.join(uploadsDir, filename);
      if (!fs.existsSync(oldPath)) continue;

      const ownerDirectory = path.join(privateDocsDir, String(row.owner_id));
      fs.mkdirSync(ownerDirectory, { recursive: true });
      const newPath = path.join(ownerDirectory, filename);
      if (!fs.existsSync(newPath)) fs.copyFileSync(oldPath, newPath);
      doc.url = `/api/private-documents/${row.owner_id}/${filename}`;
      changed = true;
    }
    if (changed) {
      database.prepare('UPDATE boarding_houses SET docs_json = ? WHERE id = ?')
        .run(JSON.stringify(docs), row.id);
    }
  }
}

function isVisibleToStudents(row) {
  return row.accredited === 1 && row.status === 'active' && (allowDemoData || !row.is_demo);
}

function formatShortDate(date = new Date()) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function computePriceSummary(roomTypes = [], fallbackMin = 1500, fallbackMax = 3000) {
  if (!Array.isArray(roomTypes) || roomTypes.length === 0) {
    return { minPrice: fallbackMin, maxPrice: fallbackMax, roomsOpen: 0, availabilityLabel: 'Full' };
  }
  const prices = roomTypes.map((r) => Number(r.price) || 0).filter((p) => p > 0);
  const openTotal = roomTypes.reduce((sum, r) => sum + Math.max(0, Number(r.openCount) || 0), 0);
  const minPrice = prices.length ? Math.min(...prices) : fallbackMin;
  const maxPrice = prices.length ? Math.max(...prices) : fallbackMax;
  const availabilityLabel =
    openTotal <= 0 ? 'Full' : openTotal === 1 ? '1 room open' : `${openTotal} rooms open`;
  return { minPrice, maxPrice, roomsOpen: openTotal, availabilityLabel };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, campus: 'Caraga State University - Ampayon, Butuan City' });
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, phone = '', role = 'owner' } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (String(password).length < 12) {
    return res.status(400).json({ error: 'Password must be at least 12 characters.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const safeRole = role === 'student' ? 'student' : 'owner';

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }

  const now = new Date().toISOString();
  const resInsert = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, phone, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(String(name).trim(), normalizedEmail, hashPassword(String(password)), safeRole, String(phone).trim(), now);

  const userId = Number(resInsert.lastInsertRowid);
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, now);

  res.status(201).json({
    token,
    user: { id: userId, name: String(name).trim(), email: normalizedEmail, role: safeRole, phone: String(phone).trim() },
  });
});

app.post('/api/auth/demo-login', (req, res) => {
  if (!allowDemoData || process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Demo login is unavailable.' });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = db.prepare(
    `SELECT * FROM users WHERE email = ? AND role IN ('owner', 'admin') AND is_demo = 1`
  ).get(email);
  if (!user) {
    return res.status(404).json({ error: 'Demo account not found.' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    user.id,
    new Date().toISOString()
  );
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (
    !user ||
    (!allowDemoData && user.is_demo) ||
    !verifyPassword(String(password), user.password_hash)
  ) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    user.id,
    new Date().toISOString()
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  res.json({ ok: true });
});

// Demo owner accounts directory (for easy testing)
app.get('/api/auth/demo-accounts', (_req, res) => {
  if (!allowDemoData) return res.json({ accounts: [] });
  const accounts = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, bh.name as house_name
       FROM users u
       LEFT JOIN boarding_houses bh ON bh.owner_id = u.id
       WHERE u.role IN ('owner', 'admin') AND u.is_demo = 1
       ORDER BY CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END, u.id ASC`
    )
    .all();
  res.json({ accounts });
});

// Photos are public listing media; accreditation documents remain private.
app.post(
  '/api/upload/photos',
  requireAuth,
  requireOwnerOrAdmin,
  (req, res, next) => uploadFiles(photoUpload, req, res, next),
  (req, res) => {
    const files = (req.files || []).map((f) => ({
      name: f.originalname,
      url: `/uploads/photos/${f.filename}`,
      size: f.size,
    }));
    res.status(201).json({ files });
  }
);

app.post(
  '/api/upload/documents',
  requireAuth,
  requireOwnerOrAdmin,
  (req, res, next) => uploadFiles(documentUpload, req, res, next),
  (req, res) => {
    const files = (req.files || []).map((f) => ({
      name: f.originalname,
      url: `/api/private-documents/${req.user.id}/${f.filename}`,
      size: f.size,
    }));
    res.status(201).json({ files });
  }
);

app.get('/api/private-documents/:ownerId/:filename', requireAuth, requireOwnerOrAdmin, (req, res) => {
  const ownerId = Number(req.params.ownerId);
  const { filename } = req.params;
  if (!/^\d+-[a-f0-9]{12}\.(pdf|jpe?g|png)$/i.test(filename)) {
    return res.status(404).json({ error: 'Document not found.' });
  }
  if (!Number.isSafeInteger(ownerId) || ownerId < 1) {
    return res.status(404).json({ error: 'Document not found.' });
  }
  if (req.user.role !== 'admin' && ownerId !== req.user.id) {
    return res.status(403).json({ error: 'You do not have permission to access this document.' });
  }
  const url = `/api/private-documents/${ownerId}/${filename}`;
  const rows =
    req.user.role === 'admin'
      ? db.prepare('SELECT owner_id, docs_json FROM boarding_houses WHERE (? = 1 OR is_demo = 0)').all(allowDemoData ? 1 : 0)
      : db.prepare('SELECT owner_id, docs_json FROM boarding_houses WHERE owner_id = ? AND (? = 1 OR is_demo = 0)').all(ownerId, allowDemoData ? 1 : 0);
  const document = rows
    .flatMap((row) => parseJsonArray(row.docs_json).map((doc) => ({ ...doc, ownerId: row.owner_id })))
    .find((doc) => doc.ownerId === ownerId && doc.url === url);
  if (!document) {
    return res.status(404).json({ error: 'Document not found.' });
  }
  const filePath = path.join(privateDocsDir, String(ownerId), filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Document file not found.' });
  }
  res.download(filePath, document.name);
});

// Serve historical uploads only when they are still referenced by an authorized listing.
app.get('/uploads/:filename', (req, res) => {
  const { filename } = req.params;
  if (!/^\d+-[a-f0-9]{12}\.[a-zA-Z0-9]{1,8}$/.test(filename)) {
    return res.status(404).end();
  }
  const url = `/uploads/${filename}`;
  const rows = db.prepare('SELECT * FROM boarding_houses').all();
  for (const row of rows) {
    if (parseJsonArray(row.photos_json).includes(url) && isVisibleToStudents(row)) {
      return res.sendFile(path.join(uploadsDir, filename));
    }
  }
  res.status(404).end();
});

// Public accredited boarding houses for students
app.get('/api/houses', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM boarding_houses
       WHERE accredited = 1 AND status = 'active' AND (? = 1 OR is_demo = 0)
       ORDER BY distance_meters ASC, id ASC`
    )
    .all(allowDemoData ? 1 : 0);
  const commentCounts = db
    .prepare('SELECT house_id, COUNT(*) as count FROM comments GROUP BY house_id')
    .all();
  const countMap = Object.fromEntries(commentCounts.map((c) => [c.house_id, c.count]));

  res.json({
    houses: rows.map((r) => {
      const house = serializeHouse(r);
      delete house.docs;
      return { ...house, commentCount: countMap[r.id] || 0 };
    }),
  });
});

// House detail + comments + accreditation logs
app.get('/api/houses/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  const user = getAuthUser(req);
  const isOwnerOrAdmin = user && (user.role === 'admin' || user.id === row.owner_id);
  if ((!allowDemoData && row.is_demo) || (!isVisibleToStudents(row) && !isOwnerOrAdmin)) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }

  const comments = db
    .prepare('SELECT * FROM comments WHERE house_id = ? ORDER BY id DESC')
    .all(id)
    .map((c) => ({
      id: c.id,
      houseId: c.house_id,
      studentName: c.student_name,
      studentProgram: c.student_program,
      tag: c.tag,
      comment: c.comment,
      createdAt: c.created_at,
    }));

  const logs = db
    .prepare('SELECT * FROM accreditation_logs WHERE house_id = ? ORDER BY id DESC')
    .all(id)
    .map((l) => ({
      id: l.id,
      houseId: l.house_id,
      status: l.status,
      reviewerName: l.reviewer_name,
      note: l.note,
      createdAt: l.created_at,
    }));

  const house = serializeHouse(row);
  if (!isOwnerOrAdmin) delete house.docs;
  res.json({ house, comments, logs });
});

// Student comments on a boarding house
app.get('/api/houses/:id/comments', (req, res) => {
  const id = Number(req.params.id);
  const house = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!house || !isVisibleToStudents(house)) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  const comments = db
    .prepare('SELECT * FROM comments WHERE house_id = ? ORDER BY id DESC')
    .all(id)
    .map((c) => ({
      id: c.id,
      houseId: c.house_id,
      studentName: c.student_name,
      studentProgram: c.student_program,
      tag: c.tag,
      comment: c.comment,
      createdAt: c.created_at,
    }));
  res.json({ comments });
});

app.post('/api/houses/:id/comments', (req, res) => {
  const id = Number(req.params.id);
  const house = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!house || !isVisibleToStudents(house)) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }

  const { studentName, studentProgram = 'CSU Student', tag = 'CSU Student', comment } = req.body || {};
  if (!studentName || !comment || !String(comment).trim()) {
    return res.status(400).json({ error: 'Your name and comment are required.' });
  }

  const createdAt = formatShortDate();
  const result = db
    .prepare(
      `INSERT INTO comments (house_id, student_name, student_program, tag, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      String(studentName).trim().slice(0, 60),
      String(studentProgram).trim().slice(0, 60) || 'CSU Student',
      String(tag).trim().slice(0, 30) || 'CSU Student',
      String(comment).trim().slice(0, 600),
      createdAt
    );

  res.status(201).json({
    comment: {
      id: Number(result.lastInsertRowid),
      houseId: id,
      studentName: String(studentName).trim(),
      studentProgram: String(studentProgram).trim() || 'CSU Student',
      tag: String(tag).trim() || 'CSU Student',
      comment: String(comment).trim(),
      createdAt,
    },
  });
});

// Report a problem
app.post('/api/houses/:id/report', (req, res) => {
  const id = Number(req.params.id);
  const house = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!house || !isVisibleToStudents(house)) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  const { reason, details = '', reporterName = 'CSU Student' } = req.body || {};
  if (!reason) {
    return res.status(400).json({ error: 'Please choose a reason.' });
  }
  const now = formatShortDate();
  const result = db
    .prepare(
      `INSERT INTO problem_reports (house_id, reason, details, reporter_name, status, created_at)
       VALUES (?, ?, ?, ?, 'open', ?)`
    )
    .run(id, String(reason), String(details), String(reporterName), now);
  res.status(201).json({ id: Number(result.lastInsertRowid), ok: true });
});

// Owner Portal routes
app.get('/api/owner/houses', requireAuth, (req, res) => {
  const rows = req.user.role === 'admin'
    ? db.prepare('SELECT * FROM boarding_houses WHERE (? = 1 OR is_demo = 0) ORDER BY id DESC').all(allowDemoData ? 1 : 0)
    : db.prepare('SELECT * FROM boarding_houses WHERE owner_id = ? AND (? = 1 OR is_demo = 0) ORDER BY id DESC').all(req.user.id, allowDemoData ? 1 : 0);

  const houses = rows.map((row) => {
    const logs = db
      .prepare('SELECT * FROM accreditation_logs WHERE house_id = ? ORDER BY id DESC')
      .all(row.id)
      .map((l) => ({
        id: l.id,
        status: l.status,
        reviewerName: l.reviewer_name,
        note: l.note,
        createdAt: l.created_at,
      }));
    return { ...serializeHouse(row), logs };
  });

  res.json({ houses });
});

// Owner creates a new boarding house & submits CSU accreditation application
app.post('/api/owner/houses', requireAuth, (req, res) => {
  const body = req.body || {};
  const {
    name,
    ownerName = req.user.name,
    contactNumber = req.user.phone || '',
    address,
    landmark = '',
    lat,
    lng,
    roomTypes = [],
    inclusions = [],
    houseRules = '',
    ownerNote = '',
    houseType = 'Any',
    vibe = 'Calm',
    curfew = '10:00 PM',
    photos = [],
    docs = [],
    iconVariant = 1,
  } = body;

  if (!name || !address || typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'House name, address, and map coordinates are required.' });
  }

  const dist = computeDistanceMeters(lat, lng);
  const priceStats = computePriceSummary(roomTypes, Number(body.minPrice) || 1500, Number(body.maxPrice) || 3000);
  const nowIso = new Date().toISOString();
  const shortDate = formatShortDate();
  const finalPhotos =
    Array.isArray(photos) && photos.length > 0 ? photos : ['/assets/houses/house-studio.svg'];

  // Per MVP plan: Only university admin can grant accredited badge! Application starts at 'Submitted'
  const insertRes = db
    .prepare(
      `INSERT INTO boarding_houses (
        owner_id, name, owner_name, contact_number, address, landmark, lat, lng,
        distance_meters, accredited, accreditation_ref, accreditation_valid_until,
        accreditation_status, inspection_date, admin_notes, min_price, max_price,
        rooms_open, availability_label, room_types_json, inclusions_json,
        house_rules, owner_note, house_type, vibe, curfew, photos_json, docs_json,
        icon_variant, status, last_updated, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', '', 'Submitted', '', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    )
    .run(
      req.user.id,
      String(name).trim(),
      String(ownerName).trim(),
      String(contactNumber).trim(),
      String(address).trim(),
      String(landmark).trim(),
      lat,
      lng,
      dist,
      priceStats.minPrice,
      priceStats.maxPrice,
      priceStats.roomsOpen,
      priceStats.availabilityLabel,
      JSON.stringify(roomTypes),
      JSON.stringify(inclusions),
      String(houseRules).trim(),
      String(ownerNote).trim(),
      houseType,
      vibe,
      curfew,
      JSON.stringify(finalPhotos),
      JSON.stringify(docs),
      Number(iconVariant) || 1,
      shortDate,
      nowIso
    );

  const houseId = Number(insertRes.lastInsertRowid);
  db.prepare(
    `INSERT INTO accreditation_logs (house_id, status, reviewer_name, note, created_at)
     VALUES (?, 'Submitted', ?, 'Accreditation application submitted by boarding house owner.', ?)`
  ).run(houseId, req.user.name, shortDate);

  const created = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(houseId);
  res.status(201).json({ house: serializeHouse(created) });
});

// Owner updates boarding house (name, location, photos, prices, availability, rules, docs)
app.put('/api/owner/houses/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  if (!allowDemoData && existing.is_demo) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  if (existing.owner_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You do not have permission to edit this boarding house.' });
  }

  const body = req.body || {};
  const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
  const nextOwnerName = body.ownerName !== undefined ? String(body.ownerName).trim() : existing.owner_name;
  const nextContact = body.contactNumber !== undefined ? String(body.contactNumber).trim() : existing.contact_number;
  const nextAddress = body.address !== undefined ? String(body.address).trim() : existing.address;
  const nextLandmark = body.landmark !== undefined ? String(body.landmark).trim() : existing.landmark;
  const nextLat = typeof body.lat === 'number' ? body.lat : existing.lat;
  const nextLng = typeof body.lng === 'number' ? body.lng : existing.lng;
  const nextDist = computeDistanceMeters(nextLat, nextLng);

  const existingRooms = JSON.parse(existing.room_types_json || '[]');
  const nextRooms = Array.isArray(body.roomTypes) ? body.roomTypes : existingRooms;
  const priceStats = computePriceSummary(nextRooms, existing.min_price, existing.max_price);

  const nextInclusions = Array.isArray(body.inclusions)
    ? body.inclusions
    : JSON.parse(existing.inclusions_json || '[]');
  const nextPhotos = Array.isArray(body.photos) && body.photos.length > 0
    ? body.photos
    : JSON.parse(existing.photos_json || '[]');
  const existingDocs = parseJsonArray(existing.docs_json);
  const nextDocs = Array.isArray(body.docs) ? body.docs : existingDocs;

  const nextRules = body.houseRules !== undefined ? String(body.houseRules) : existing.house_rules;
  const nextNote = body.ownerNote !== undefined ? String(body.ownerNote) : existing.owner_note;
  const nextHouseType = body.houseType !== undefined ? body.houseType : existing.house_type;
  const nextVibe = body.vibe !== undefined ? body.vibe : existing.vibe;
  const nextCurfew = body.curfew !== undefined ? body.curfew : existing.curfew;
  const nextIconVariant = body.iconVariant !== undefined ? Number(body.iconVariant) : existing.icon_variant;
  const shortDate = formatShortDate();

  const accreditationSensitiveChange =
    Boolean(existing.accredited) &&
    (nextName !== existing.name ||
      nextAddress !== existing.address ||
      nextLandmark !== existing.landmark ||
      nextLat !== existing.lat ||
      nextLng !== existing.lng ||
      JSON.stringify(nextDocs) !== JSON.stringify(existingDocs));

  let nextAccStatus = existing.accreditation_status;
  let nextAccredited = existing.accredited;
  let nextInspectionDate = existing.inspection_date;
  if (accreditationSensitiveChange) {
    nextAccStatus = 'Under review';
    nextAccredited = 0;
    nextInspectionDate = '';
  } else if (body.resubmitAccreditation && existing.accreditation_status === 'Needs changes') {
    nextAccStatus = 'Submitted';
    db.prepare(
      `INSERT INTO accreditation_logs (house_id, status, reviewer_name, note, created_at)
       VALUES (?, 'Submitted', ?, 'Owner updated requirements and re-submitted for CSU accreditation.', ?)`
    ).run(id, req.user.name, shortDate);
  }

  db.prepare(
    `UPDATE boarding_houses SET
      name = ?, owner_name = ?, contact_number = ?, address = ?, landmark = ?,
      lat = ?, lng = ?, distance_meters = ?, min_price = ?, max_price = ?,
      rooms_open = ?, availability_label = ?, room_types_json = ?, inclusions_json = ?,
      house_rules = ?, owner_note = ?, house_type = ?, vibe = ?, curfew = ?,
      photos_json = ?, docs_json = ?, icon_variant = ?, accreditation_status = ?,
      accredited = ?, inspection_date = ?, last_updated = ?
     WHERE id = ?`
  ).run(
    nextName,
    nextOwnerName,
    nextContact,
    nextAddress,
    nextLandmark,
    nextLat,
    nextLng,
    nextDist,
    priceStats.minPrice,
    priceStats.maxPrice,
    priceStats.roomsOpen,
    priceStats.availabilityLabel,
    JSON.stringify(nextRooms),
    JSON.stringify(nextInclusions),
    nextRules,
    nextNote,
    nextHouseType,
    nextVibe,
    nextCurfew,
    JSON.stringify(nextPhotos),
    JSON.stringify(nextDocs),
    nextIconVariant,
    nextAccStatus,
    nextAccredited,
    nextInspectionDate,
    shortDate,
    id
  );

  if (accreditationSensitiveChange) {
    db.prepare(
      `INSERT INTO accreditation_logs (house_id, status, reviewer_name, note, created_at)
       VALUES (?, 'Under review', ?, ?, ?)`
    ).run(
      id,
      req.user.name,
      'Accreditation-sensitive details changed; listing returned to CSU review.',
      shortDate
    );
  }

  const updated = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  const logs = db
    .prepare('SELECT * FROM accreditation_logs WHERE house_id = ? ORDER BY id DESC')
    .all(id)
    .map((l) => ({
      id: l.id,
      status: l.status,
      reviewerName: l.reviewer_name,
      note: l.note,
      createdAt: l.created_at,
    }));

  res.json({ house: { ...serializeHouse(updated), logs } });
});

app.patch('/api/owner/houses/:id/status', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  if (!allowDemoData && existing.is_demo) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  if (existing.owner_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You do not have permission to manage this boarding house.' });
  }

  const { status } = req.body || {};
  if (status !== 'active' && status !== 'hidden') {
    return res.status(400).json({ error: 'Listing status must be active or hidden.' });
  }

  db.prepare('UPDATE boarding_houses SET status = ?, last_updated = ? WHERE id = ?')
    .run(status, formatShortDate(), id);
  const updated = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  res.json({ house: serializeHouse(updated) });
});

app.delete('/api/owner/houses/:id', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only CSU admins can permanently delete a boarding house.' });
  }
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM boarding_houses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  if (!allowDemoData && existing.is_demo) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }

  db.prepare('DELETE FROM boarding_houses WHERE id = ?').run(id);
  res.json({ ok: true });
});

// CSU Accreditation Admin routes
app.get('/api/admin/applications', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'CSU Admin access required.' });
  }
  const rows = db
    .prepare(
      `SELECT * FROM boarding_houses
       WHERE (? = 1 OR is_demo = 0)
       ORDER BY CASE WHEN accredited = 0 THEN 0 ELSE 1 END, id DESC`
    )
    .all(allowDemoData ? 1 : 0);

  const reports = db
    .prepare(
      `SELECT r.*, bh.name as house_name
       FROM problem_reports r
       JOIN boarding_houses bh ON bh.id = r.house_id
       WHERE (? = 1 OR bh.is_demo = 0)
       ORDER BY r.id DESC`
    )
    .all(allowDemoData ? 1 : 0);

  const houses = rows.map((r) => {
    const logs = db
      .prepare('SELECT * FROM accreditation_logs WHERE house_id = ? ORDER BY id DESC')
      .all(r.id)
      .map((l) => ({
        id: l.id,
        status: l.status,
        reviewerName: l.reviewer_name,
        note: l.note,
        createdAt: l.created_at,
      }));
    return { ...serializeHouse(r), logs };
  });

  res.json({ houses, reports });
});

app.post('/api/admin/houses/:id/decision', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only CSU accreditation admins can review applications.' });
  }
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }
  if (!allowDemoData && existing.is_demo) {
    return res.status(404).json({ error: 'Boarding house not found.' });
  }

  const {
    status,
    note = '',
    inspectionDate = '',
    ownerIdentityVerified = false,
    documentsReviewed = false,
  } = req.body || {};
  const allowed = ['Submitted', 'Under review', 'Inspection scheduled', 'Accredited', 'Needs changes'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid accreditation status.' });
  }
  if (status === 'Accredited' && (ownerIdentityVerified !== true || documentsReviewed !== true)) {
    return res.status(400).json({
      error: 'Confirm the owner identity and review the submitted documents before granting accreditation.',
    });
  }

  const accredited = status === 'Accredited' ? 1 : 0;
  const ref =
    status === 'Accredited'
      ? existing.accreditation_ref || `CSU-BH-${String(id).padStart(3, '0')}`
      : existing.accreditation_ref;
  const validUntil = status === 'Accredited' ? 'Mar 2027' : existing.accreditation_valid_until;
  const shortDate = formatShortDate();
  const decisionNote =
    status === 'Accredited'
      ? `${String(note || 'CSU accreditation approved.')} Owner identity and submitted documents were reviewed.`
      : String(note || '');

  db.prepare(
    `UPDATE boarding_houses
     SET accredited = ?, accreditation_status = ?, accreditation_ref = ?,
         accreditation_valid_until = ?, inspection_date = ?, admin_notes = ?, last_updated = ?
     WHERE id = ?`
  ).run(
    accredited,
    status,
    ref,
    validUntil,
    String(inspectionDate || existing.inspection_date || ''),
    decisionNote,
    shortDate,
    id
  );

  db.prepare(
    `INSERT INTO accreditation_logs (house_id, status, reviewer_name, note, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, status, req.user.name, decisionNote || `Status updated to ${status}`, shortDate);

  const updated = db.prepare('SELECT * FROM boarding_houses WHERE id = ?').get(id);
  const logs = db
    .prepare('SELECT * FROM accreditation_logs WHERE house_id = ? ORDER BY id DESC')
    .all(id)
    .map((l) => ({
      id: l.id,
      status: l.status,
      reviewerName: l.reviewer_name,
      note: l.note,
      createdAt: l.created_at,
    }));

  res.json({ house: { ...serializeHouse(updated), logs } });
});

// Serve built frontend in production
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`CSU Boarding House Finder API running on http://localhost:${PORT}`);
});
