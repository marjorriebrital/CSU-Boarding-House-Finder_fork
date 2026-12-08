import crypto from 'node:crypto';
import { db, computeDistanceMeters, hashPassword } from './db.mjs';

export function seedIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM boarding_houses').get();
  if (countRow.cnt > 0) return;

  const now = new Date().toISOString();
  const demoPasswordHash = hashPassword(crypto.randomBytes(32).toString('hex'));

  // Create CSU Accreditation Admin
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, phone, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);

  insertUser.run(
    'CSU Office of Student Affairs',
    'admin@carsu.edu.ph',
    demoPasswordHash,
    'admin',
    '085-341-2296',
    now
  );

  // Sample houses strictly from BH NAMES.pdf around Ampayon, Butuan City (CSU Main Campus)
  const houses = [
    {
      email: 'nina@spotmybh.ph',
      name: 'La Niña Studio Suites',
      ownerName: 'Niña May Tayo',
      contactNumber: '0917-482-1934',
      address: 'Purok 4, Brgy. Ampayon, Butuan City (near CSU Main Gate)',
      landmark: '4 min walk to CSU Main Gate',
      lat: 8.9551,
      lng: 125.5948,
      accredited: 1,
      accreditationRef: 'CSU-BH-001',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 2500,
      maxPrice: 3800,
      roomsOpen: 3,
      availabilityLabel: '3 rooms open',
      roomTypes: [
        { name: 'Twin-share Studio', details: 'Bed with foam, study desk & chair', price: 2500, openCount: 2, category: 'shared' },
        { name: 'Solo Studio', details: 'Private space, study desk, sub-metered electric', price: 3800, openCount: 1, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Study Desk', 'CCTV'],
      houseRules: '1 mo advance + 1 mo deposit; min. 1 semester; 10:00 PM curfew (gate pass for thesis/lab); lobby visitors until 8:00 PM; no pets or heavy room cooking.',
      ownerNote: 'Ideal for students who want a quiet study desk and CCTV-secured halls just minutes from CSU Main Gate.',
      houseType: 'Any',
      vibe: 'Quiet',
      curfew: '10:00 PM',
      photos: ['/assets/houses/house-studio.svg', '/assets/houses/room-solo.svg', '/assets/houses/study-nook.svg'],
      iconVariant: 1,
      lastUpdated: 'Dec 4, 2026',
    },
    {
      email: 'juliever@spotmybh.ph',
      name: 'Rapatan Co-Living & Dorm',
      ownerName: 'Juliever Rapatan',
      contactNumber: '0928-615-7409',
      address: 'Purok 3, Brgy. Ampayon, Butuan City',
      landmark: 'Near Ampayon Barangay Hall & Eateries',
      lat: 8.9539,
      lng: 125.5975,
      accredited: 1,
      accreditationRef: 'CSU-BH-002',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 1000,
      maxPrice: 1600,
      roomsOpen: 5,
      availabilityLabel: '5 beds open',
      roomTypes: [
        { name: 'Bunk Bedspace', details: 'Bunk bed with foam, personal locker', price: 1000, openCount: 4, category: 'bedspace' },
        { name: '2-Person Dorm', details: 'Shared study/dining tables, laundry area', price: 1600, openCount: 1, category: 'shared' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Laundry Area', 'Lockers'],
      houseRules: '1 mo advance + 0.5 mo deposit; min. 3 months; 9:30 PM gate closing with logbook; quiet hours at 9:00 PM on weekdays; no overnight guests; clean dishes/laundry right away.',
      ownerNote: 'Budget-friendly bunk and 2-person dorm with personal lockers and shared study tables.',
      houseType: 'Any',
      vibe: 'Quiet',
      curfew: '9:30 PM',
      photos: ['/assets/houses/house-dorm.svg', '/assets/houses/room-bedspace.svg', '/assets/houses/study-nook.svg'],
      iconVariant: 3,
      lastUpdated: 'Dec 5, 2026',
    },
    {
      email: 'pj@spotmybh.ph',
      name: 'The Evangelista Hub',
      ownerName: 'PJ Evangelista',
      contactNumber: '0919-834-2518',
      address: 'Campus Ave, Purok 4, Brgy. Ampayon, Butuan City',
      landmark: 'Across Campus Ave side street',
      lat: 8.9578,
      lng: 125.5936,
      accredited: 1,
      accreditationRef: 'CSU-BH-003',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 1800,
      maxPrice: 2800,
      roomsOpen: 3,
      availabilityLabel: '3 rooms open',
      roomTypes: [
        { name: '2-Share Room', details: 'Bed frame & mattress, study nook, cabinet', price: 1800, openCount: 2, category: 'shared' },
        { name: 'Solo Room', details: 'Built-in cabinet, study nook, gated security', price: 2800, openCount: 1, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Kitchen', 'Gated Security', 'Study Nook'],
      houseRules: '1 mo advance + 1 mo deposit; min. 1 semester; 10:30 PM curfew (ID/pass for late classes/org events); pantry appliances with small fee; no smoking, vaping, or alcohol.',
      ownerNote: 'Clean gated compound with shared pantry (induction & rice cooker access) and built-in study nooks.',
      houseType: 'Any',
      vibe: 'Calm',
      curfew: '10:30 PM',
      photos: ['/assets/houses/house-hub.svg', '/assets/houses/room-solo.svg', '/assets/houses/pantry-nook.svg'],
      iconVariant: 2,
      lastUpdated: 'Dec 3, 2026',
    },
    {
      email: 'jules@spotmybh.ph',
      name: "Andre's Urban Pad",
      ownerName: 'Jules Andre Boyles',
      contactNumber: '0945-729-8612',
      address: 'KM 7 National Highway, Brgy. Ampayon, Butuan City',
      landmark: 'Along National Highway near Jollibee Ampayon',
      lat: 8.9544,
      lng: 125.5994,
      accredited: 1,
      accreditationRef: 'CSU-BH-004',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 2000,
      maxPrice: 3200,
      roomsOpen: 2,
      availabilityLabel: '2 rooms open',
      roomTypes: [
        { name: 'Shared Room', details: 'Bed with mattress, study table, parking access', price: 2000, openCount: 1, category: 'shared' },
        { name: 'Solo Pad', details: 'Private room, sub-metered fan/laptop outlet', price: 3200, openCount: 1, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Parking'],
      houseRules: '1 mo advance + 1 mo deposit; min. 6 months (1 semester); 10:00 PM gate lockup; high-wattage appliances need approval; parking limited to registered tenants.',
      ownerNote: 'Right along KM 7 Highway with dedicated bike and motorcycle parking for commuting students.',
      houseType: 'Boys only',
      vibe: 'Social',
      curfew: '10:00 PM',
      photos: ['/assets/houses/house-urban.svg', '/assets/houses/room-solo.svg', '/assets/houses/study-nook.svg'],
      iconVariant: 4,
      lastUpdated: 'Dec 4, 2026',
    },
    {
      email: 'carlo@spotmybh.ph',
      name: 'The Ampayon Lofts',
      ownerName: 'Carlo Mendoza',
      contactNumber: '0936-504-9187',
      address: 'Purok 8, Brgy. Ampayon, Butuan City',
      landmark: 'North of CSU Engineering Building',
      lat: 8.9592,
      lng: 125.5952,
      accredited: 1,
      accreditationRef: 'CSU-BH-005',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 2200,
      maxPrice: 3500,
      roomsOpen: 2,
      availabilityLabel: '2 lofts open',
      roomTypes: [
        { name: 'Shared Loft', details: 'Loft bed above study desk, wardrobe cabinet', price: 2200, openCount: 1, category: 'shared' },
        { name: 'Solo Loft', details: 'Private loft setup, free drinking water refills', price: 3500, openCount: 1, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Drinking Water', 'CCTV', 'Study Desk'],
      houseRules: '1 mo advance + 1 mo deposit; min. 1 semester; 10:00 PM curfew; no climbing/standing on desks or loft rails; reception/study visitors until 8:00 PM.',
      ownerNote: 'Space-saving loft beds over full-width study desks, plus free drinking water refills and hallway CCTV.',
      houseType: 'Any',
      vibe: 'Calm',
      curfew: '10:00 PM',
      photos: ['/assets/houses/house-studio.svg', '/assets/houses/study-nook.svg', '/assets/houses/room-solo.svg'],
      iconVariant: 1,
      lastUpdated: 'Dec 5, 2026',
    },
    {
      email: 'maricel@spotmybh.ph',
      name: 'Narra Co-Living Spaces',
      ownerName: 'Maricel Villanueva',
      contactNumber: '0915-298-6473',
      address: 'Purok 2-A, Brgy. Ampayon, Butuan City',
      landmark: '5 min walk via Purok 2-A path',
      lat: 8.9525,
      lng: 125.5956,
      accredited: 1,
      accreditationRef: 'CSU-BH-006',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 1200,
      maxPrice: 2000,
      roomsOpen: 4,
      availabilityLabel: '4 slots open',
      roomTypes: [
        { name: 'Bedspace', details: 'Bed with foam, shared study lounge with outlets', price: 1200, openCount: 3, category: 'bedspace' },
        { name: 'Shared Room', details: 'Shared room, fast Wi-Fi for online classes', price: 2000, openCount: 1, category: 'shared' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Kitchen', 'Study Lounge'],
      houseRules: '1 mo advance + 0.5 mo deposit; semester or monthly renewal; 9:30 PM curfew; keep shared kitchen/lounge tidy; no pets; quiet study vibe after 8:30 PM.',
      ownerNote: 'Fast fiber Wi-Fi tailored for online classes, common sink & fridge, and weekly common area cleaning.',
      houseType: 'Girls only',
      vibe: 'Quiet',
      curfew: '9:30 PM',
      photos: ['/assets/houses/house-dorm.svg', '/assets/houses/pantry-nook.svg', '/assets/houses/room-bedspace.svg'],
      iconVariant: 2,
      lastUpdated: 'Dec 6, 2026',
    },
    {
      email: 'ramon@spotmybh.ph',
      name: 'CSU Ridge Suites',
      ownerName: 'Ramon Delgado',
      contactNumber: '0998-317-5820',
      address: 'Upper Ridge, Purok 8, Brgy. Ampayon, Butuan City',
      landmark: 'Elevated street behind CSU Sports Oval',
      lat: 8.9604,
      lng: 125.5988,
      accredited: 1,
      accreditationRef: 'CSU-BH-007',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 2800,
      maxPrice: 4000,
      roomsOpen: 1,
      availabilityLabel: '1 suite open',
      roomTypes: [
        { name: 'Twin Suite', details: 'Semi-private CR, bed with foam, study desk', price: 2800, openCount: 1, category: 'shared' },
        { name: 'Private Suite w/ CR', details: 'Own CR, key/gate pass access, quiet ridge', price: 4000, openCount: 0, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Own CR', 'Gate Pass'],
      houseRules: '1 mo advance + 1 mo deposit; min. 1 semester; 11:00 PM curfew with valid CSU ID; waste segregation required; no unauthorized subleasing or bedspace transfer.',
      ownerNote: 'Suites with private or semi-private CR and 11:00 PM curfew flexibility for students with valid CSU ID.',
      houseType: 'Girls only',
      vibe: 'Calm',
      curfew: '11:00 PM',
      photos: ['/assets/houses/house-hub.svg', '/assets/houses/room-solo.svg', '/assets/houses/study-nook.svg'],
      iconVariant: 3,
      lastUpdated: 'Dec 2, 2026',
    },
    {
      email: 'jocelyn@spotmybh.ph',
      name: 'Hearth & Haven Student Pad',
      ownerName: 'Jocelyn Navarro',
      contactNumber: '0927-941-3065',
      address: 'Purok 3, Brgy. Ampayon, Butuan City',
      landmark: 'Near Ampayon Public Market road',
      lat: 8.9516,
      lng: 125.5934,
      accredited: 1,
      accreditationRef: 'CSU-BH-008',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 1400,
      maxPrice: 2400,
      roomsOpen: 3,
      availabilityLabel: '3 rooms open',
      roomTypes: [
        { name: 'Shared Room', details: 'Bed with foam, fan + charging included', price: 1400, openCount: 2, category: 'shared' },
        { name: 'Solo Room', details: 'Study desk, shared heating/cooking corner', price: 2400, openCount: 1, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Kitchen', 'Electricity incl.'],
      houseRules: '1 mo advance + 0.5 mo deposit; min. 3 months; 10:00 PM curfew (advance notice for late CSU activities); off-peak shared cooking; close doors when cooling/lights are on.',
      ownerNote: 'Basic electricity for fan & laptop charging already included in the monthly rate, plus cooking corner.',
      houseType: 'Any',
      vibe: 'Social',
      curfew: '10:00 PM',
      photos: ['/assets/houses/house-urban.svg', '/assets/houses/pantry-nook.svg', '/assets/houses/room-bedspace.svg'],
      iconVariant: 4,
      lastUpdated: 'Dec 5, 2026',
    },
    {
      email: 'dante@spotmybh.ph',
      name: 'The GreenHub Residences',
      ownerName: 'Dante Alcantara',
      contactNumber: '0908-672-4159',
      address: 'Purok 4 Highway Side, Brgy. Ampayon, Butuan City',
      landmark: 'Near Wilcon & Highway Junction',
      lat: 8.9557,
      lng: 125.6012,
      accredited: 1,
      accreditationRef: 'CSU-BH-009',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 1300,
      maxPrice: 2500,
      roomsOpen: 4,
      availabilityLabel: '4 slots open',
      roomTypes: [
        { name: 'Dorm Bedspace', details: 'Bed with foam, personal cabinet, backup lights', price: 1300, openCount: 3, category: 'bedspace' },
        { name: 'Solo Room', details: 'Private room, covered bike parking, study Wi-Fi', price: 2500, openCount: 1, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Parking', 'Backup Power'],
      houseRules: '1 mo advance + 1 mo deposit; min. 1 semester; 10:00 PM curfew; backup lights for common/study areas only; no loud music/gatherings; 2-week move-out notice.',
      ownerNote: 'Emergency backup hallway lights during brownouts and covered bike parking for CSU commuters.',
      houseType: 'Any',
      vibe: 'Calm',
      curfew: '10:00 PM',
      photos: ['/assets/houses/house-dorm.svg', '/assets/houses/study-nook.svg', '/assets/houses/room-solo.svg'],
      iconVariant: 1,
      lastUpdated: 'Dec 4, 2026',
    },
    {
      email: 'elena@spotmybh.ph',
      name: 'Kubo Moderno Student Living',
      ownerName: 'Elena Bautista',
      contactNumber: '0966-853-2941',
      address: 'Inner Purok 2-A, Brgy. Ampayon, Butuan City',
      landmark: 'Quiet inner street off Ampayon Highway',
      lat: 8.9512,
      lng: 125.5982,
      accredited: 1,
      accreditationRef: 'CSU-BH-010',
      accreditationValidUntil: 'Mar 2027',
      accreditationStatus: 'Accredited',
      minPrice: 1000,
      maxPrice: 1800,
      roomsOpen: 0,
      availabilityLabel: 'Full',
      roomTypes: [
        { name: 'Budget Bedspace', details: 'Ventilated room, bed with foam, study table', price: 1000, openCount: 0, category: 'bedspace' },
        { name: 'Small Solo', details: 'Cozy solo room, outdoor washing/laundry area', price: 1800, openCount: 0, category: 'solo' },
      ],
      inclusions: ['Wifi', 'Water incl.', 'Laundry Area'],
      houseRules: '1 mo advance + 0.5 mo deposit (or ₱1,000 deposit for bedspace); min. 3 months; 9:00 PM quiet hours & 9:30 PM curfew; care around wood/moisture/flames; no overnight visitors.',
      ownerNote: 'Naturally ventilated modern kubo-inspired rooms with peaceful evening study hours and outdoor laundry.',
      houseType: 'Any',
      vibe: 'Quiet',
      curfew: '9:30 PM',
      photos: ['/assets/houses/house-urban.svg', '/assets/houses/room-bedspace.svg', '/assets/houses/study-nook.svg'],
      iconVariant: 3,
      lastUpdated: 'Dec 1, 2026',
    },
  ];

  const insertHouse = db.prepare(`
    INSERT INTO boarding_houses (
      owner_id, name, owner_name, contact_number, address, landmark, lat, lng,
      distance_meters, accredited, accreditation_ref, accreditation_valid_until,
      accreditation_status, inspection_date, admin_notes, min_price, max_price,
      rooms_open, availability_label, room_types_json, inclusions_json,
      house_rules, owner_note, house_type, vibe, curfew, photos_json, docs_json,
      icon_variant, status, last_updated, created_at, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const insertLog = db.prepare(`
    INSERT INTO accreditation_logs (house_id, status, reviewer_name, note, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertComment = db.prepare(`
    INSERT INTO comments (house_id, student_name, student_program, tag, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const sampleComments = [
    {
      studentName: 'Marco R.',
      program: 'BSCS 2nd Year',
      tag: 'Current Boarder',
      comment: 'Super close to CSU main gate! Wi-Fi stays stable even during evening online exams and Ate Niña replies fast.',
    },
    {
      studentName: 'Althea M.',
      program: 'BSCE 1st Year',
      tag: 'Verified Visit',
      comment: 'Visited with my parents during enrollment week. Clean hallway, bright study desks, and clear curfew rules.',
    },
    {
      studentName: 'Kenji D.',
      program: 'BSIT 3rd Year',
      tag: 'Current Boarder',
      comment: 'Great value for money. Water pressure is strong even in the morning rush before 7:30 AM classes.',
    },
  ];

  houses.forEach((h, idx) => {
    const userRes = insertUser.run(
      h.ownerName,
      h.email,
      demoPasswordHash,
      'owner',
      h.contactNumber,
      now
    );
    const ownerId = Number(userRes.lastInsertRowid);
    const dist = computeDistanceMeters(h.lat, h.lng);

    const houseRes = insertHouse.run(
      ownerId,
      h.name,
      h.ownerName,
      h.contactNumber,
      h.address,
      h.landmark,
      h.lat,
      h.lng,
      dist,
      h.accredited,
      h.accreditationRef,
      h.accreditationValidUntil,
      h.accreditationStatus,
      '',
      'Verified by CSU Student Affairs housing inspection.',
      h.minPrice,
      h.maxPrice,
      h.roomsOpen,
      h.availabilityLabel,
      JSON.stringify(h.roomTypes),
      JSON.stringify(h.inclusions),
      h.houseRules,
      h.ownerNote,
      h.houseType,
      h.vibe,
      h.curfew,
      JSON.stringify(h.photos),
      JSON.stringify([
        { name: 'Barangay Clearance 2026.pdf', type: 'Barangay Clearance', url: '' },
        { name: 'Fire Safety Inspection Cert.pdf', type: 'Fire Safety Certificate', url: '' },
      ]),
      h.iconVariant,
      'active',
      h.lastUpdated,
      now
    );

    const houseId = Number(houseRes.lastInsertRowid);
    insertLog.run(
      houseId,
      'Accredited',
      'CSU Office of Student Affairs',
      `Approved under official CSU housing list (${h.accreditationRef}).`,
      now
    );

    const c1 = sampleComments[idx % sampleComments.length];
    const c2 = sampleComments[(idx + 1) % sampleComments.length];
    insertComment.run(houseId, c1.studentName, c1.program, c1.tag, c1.comment, 'Dec 3, 2026');
    if (idx < 5) {
      insertComment.run(houseId, c2.studentName, c2.program, c2.tag, c2.comment, 'Dec 5, 2026');
    }
  });
}
