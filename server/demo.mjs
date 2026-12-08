export const DEMO_ACCOUNT_EMAILS = [
  'admin@carsu.edu.ph',
  'nina@spotmybh.ph',
  'juliever@spotmybh.ph',
  'pj@spotmybh.ph',
  'jules@spotmybh.ph',
  'carlo@spotmybh.ph',
  'maricel@spotmybh.ph',
  'ramon@spotmybh.ph',
  'jocelyn@spotmybh.ph',
  'dante@spotmybh.ph',
  'elena@spotmybh.ph',
];

export function demoDataEnabled() {
  return (
    process.env.NODE_ENV === 'development' ||
    process.env.NODE_ENV === 'test' ||
    process.env.ENABLE_DEMO_DATA === 'true'
  );
}

export function markLegacyDemoData(db) {
  const placeholders = DEMO_ACCOUNT_EMAILS.map(() => '?').join(', ');
  db.prepare(`UPDATE users SET is_demo = 1 WHERE email IN (${placeholders})`).run(
    ...DEMO_ACCOUNT_EMAILS
  );
  db.prepare(
    `UPDATE boarding_houses
     SET is_demo = 1
     WHERE owner_id IN (SELECT id FROM users WHERE is_demo = 1)`
  ).run();
}
