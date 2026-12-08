import path from 'node:path';

process.env.NODE_ENV ||= 'production';

if (process.env.NODE_ENV === 'production') {
  if (!process.env.CSU_DATA_DIR || !process.env.CSU_UPLOADS_DIR) {
    throw new Error('Production requires persistent CSU_DATA_DIR and CSU_UPLOADS_DIR paths.');
  }
  if (!path.isAbsolute(process.env.CSU_DATA_DIR) || !path.isAbsolute(process.env.CSU_UPLOADS_DIR)) {
    throw new Error('CSU_DATA_DIR and CSU_UPLOADS_DIR must be absolute paths.');
  }
}

await import('./index.mjs');
