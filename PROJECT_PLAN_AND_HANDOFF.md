# CSU Boarding House Finder — Project Plan & Handoff Documentation

> **Purpose:** Complete technical blueprint, implementation status, database schema, Figma UI mapping, and continuation guide so development can resume seamlessly in any future session.

---

## 1. Project Overview & Source Requirements

- **Campus Target:** Caraga State University (CSU) Main Campus — KM 7, National Highway, Brgy. Ampayon, Butuan City (`8.9565, 125.5964`).
- **Source Plan:** `CSU Boarding House Finder MVP Plan.pdf` (9 pages, including Section 16 Addendum: Owner Accreditation Application).
- **Seed Data:** `BH NAMES.pdf` (10 realistic Ampayon boarding houses with owners, phone numbers, rates, room types, inclusions, and rules).
- **Figma UI Reference:** `CSU Boarding House Finder – App UI` (`fileKey: Qys3H9FPxEtNFdxnqWtFyi`, pages: `Student App`, `Owner Flow`, `Design System & Character`).
- **Icon Set:** Solar Bold Icons (`@iconify/react` + `@iconify-json/solar`, matching `svgrepo.com/collection/solar-bold-icons/10`).
- **Device Support:** Mobile-first (`< 1024px` with floating bottom pill nav), responsive for Tablet & Laptop (`>= 1024px` with top navigation bar and wider grid layouts).
- **User-Requested Additions Beyond Base MVP:**
  - Boarding house owner login & registration
  - Owners can customize boarding house **name, photos, and real map pin location**
  - Owners can **apply for CSU accreditation** with document uploads and live status tracking
  - **Student comments** on each boarding house detail view
  - **100% free tech stack**

---

## 2. Free Tech Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Frontend | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 | Configured in `package.json`, `vite.config.ts`, `tsconfig.json` |
| Icons | `@iconify/react` + subset `src/utils/solarBoldIcons.json` | 44 verified `-bold` icons extracted from `@iconify-json/solar` (~46 KB) |
| Maps | Leaflet (`leaflet`) + Google Maps tiles (OSM fallback) + Google Maps Embed + Google Maps Directions links | Zero API key required out of the box |
| Backend API | Node.js v22 (`>=22` required for `node:sqlite`) + Express 4 | Runs on port `3001` (`server/index.mjs`) |
| Database | Built-in `node:sqlite` (`DatabaseSync`) | Stored at `server/data/csu_bh_finder.sqlite` (zero native build tools) |
| File Uploads | `multer` (`server/uploads/`) | Stores uploaded house photos and accreditation documents locally |
| Auth | `crypto.scryptSync` salted password hashing + Bearer token `sessions` table | Stored in SQLite |

---

## 3. Repository File Structure

```text
.
├── BH NAMES.pdf
├── CSU Boarding House Finder MVP Plan.pdf
├── PROJECT_PLAN_AND_HANDOFF.md
├── README.md
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── assets/
│       ├── figma/                  # Downloaded Figma SVGs (Kuya Cee walk/ask/onboarding, sun glow, logo, house 1–4)
│       └── houses/                 # Local SVG gallery illustrations (house-studio, house-dorm, house-hub, house-urban, room-solo, room-bedspace, study-nook, pantry-nook)
├── server/
│   ├── data/
│   │   └── csu_bh_finder.sqlite    # Auto-created SQLite database
│   ├── uploads/                    # Uploaded owner photos & accreditation docs
│   ├── db.mjs                      # SQLite schema, Haversine distance calculator, password hashing, serializer
│   ├── seed.mjs                    # Seeds CSU Admin + 10 boarding houses from BH NAMES.pdf + sample comments
│   └── index.mjs                   # Express REST API + static dist/ serving in production
└── src/
    ├── api.ts                      # Frontend API client (Bearer auth, houses, comments, reports, uploads, owner & admin endpoints)
    ├── App.tsx                     # Root state, filters, student localStorage persistence, responsive nav & portal switching
    ├── index.css                   # Tailwind v4, Fredoka/Nunito typography, custom range slider, 3D map tilt CSS
    ├── main.tsx
    ├── types.ts                    # Shared TypeScript interfaces
    ├── utils/
    │   ├── format.ts               # CSU_CAMPUS coords, peso/distance formatting, Google Maps URLs, Haversine helper
    │   └── solarBoldIcons.json     # Compact subset of Solar Bold icons
    └── components/
        ├── AdminPortal.tsx         # CSU Accreditation Office admin login, review/schedule/approve/reject, problem reports
        ├── ExploreWalkView.tsx     # Figma 02 (3D Walking Map Main Dashboard) + Figma 04 (Skip to list view)
        ├── HouseDetailModal.tsx    # Figma 03 (Detail sheet, photo carousel, Google Map embed, Call/SMS, Report, Student Comments)
        ├── KuyaCeeMascot.tsx       # 8fps Walk A–D sprite loop, Ask wave pose, and unlockable outfit color filters
        ├── MapExplorerView.tsx     # Figma 05 (Map pins, search, Near CSU / Near me) + Figma 06 (FiltersSheetModal)
        ├── OnboardingFlow.tsx      # Figma 01a (Meet Kuya Cee) + Figma 01b (Budget & preferences)
        ├── OwnerPortal.tsx         # Owner auth/demo login, accreditation application wizard, map pin picker, photo/name/price editor
        ├── ProfileAndQuizView.tsx  # Me tab, Explorer badges, Kuya Cee outfit customizer, Figma 09 (Find my match quiz), Owner/Admin links
        ├── RealCampusMap.tsx       # Leaflet map centered on CSU Ampayon with 3D perspective, price pins, Google/Satellite/Embed modes, click/drag pin picker
        ├── SavedAndCompareView.tsx # Figma 07 (Saved shortlist) + Figma 08 (Compare up to 3 houses side by side)
        └── SolarIcon.tsx           # Local Iconify Solar Bold wrapper
```

---

## 4. Design System & Figma Screen Mapping

- **Colors:**
  - Primary Green: `#0F7B55`, Deep Green: `#0A5239`, Gradient: `#14A074` → `#0A5239`
  - Sunny Gold Accent: `#FFC531`, Soft Gold: `#FFF1C7`
  - Warm Cream Background: `#FDFBF3` / `#FFF8E8`, Soft Mint: `#DDF2E8` / `#EFF9F3`
  - Text Primary: `#17302A`, Muted: `#6B7F78`, Border: `#E4EBE7`, Danger: `#E5484D`
- **Typography:** `Fredoka` (`font-display`) for headings, prices, and CTA buttons; `Nunito` (`font-body`) for body copy, chips, and badges (loaded in `index.html`).
- **Screen Mapping:**
  - `01a Onboarding — Meet Kuya Cee` & `01b Onboarding — Budget & preferences` → `OnboardingFlow.tsx`
  - `02 Explore — 3D Walking Map (Main Dashboard)` → `ExploreWalkView.tsx`
  - `03 House detail` + Student Comments → `HouseDetailModal.tsx`
  - `04 Skip to list — Accredited houses` → `ExploreWalkView.tsx` (`viewMode === 'list'`)
  - `05 Map — pins & filters` & `06 Filters sheet` → `MapExplorerView.tsx`
  - `07 Saved shortlist` & `08 Compare (up to 3)` → `SavedAndCompareView.tsx`
  - `09 Find my match — quiz` & Profile/Badges → `ProfileAndQuizView.tsx`

---

## 5. Backend API & Database Schema

### SQLite Tables (`server/db.mjs`)
1. `users` (`id`, `name`, `email`, `password_hash`, `role`: `'owner'|'admin'|'student'`, `phone`, `created_at`)
2. `sessions` (`token`, `user_id`, `created_at`)
3. `boarding_houses` (`id`, `owner_id`, `name`, `owner_name`, `contact_number`, `address`, `landmark`, `lat`, `lng`, `distance_meters`, `accredited`, `accreditation_ref`, `accreditation_valid_until`, `accreditation_status`, `inspection_date`, `admin_notes`, `min_price`, `max_price`, `rooms_open`, `availability_label`, `room_types_json`, `inclusions_json`, `house_rules`, `owner_note`, `house_type`, `vibe`, `curfew`, `photos_json`, `docs_json`, `icon_variant`, `status`, `last_updated`, `created_at`)
4. `accreditation_logs` (`id`, `house_id`, `status`, `reviewer_name`, `note`, `created_at`)
5. `comments` (`id`, `house_id`, `student_name`, `student_program`, `tag`, `comment`, `created_at`)
6. `problem_reports` (`id`, `house_id`, `reason`, `details`, `reporter_name`, `status`, `created_at`)

### REST Endpoints (`server/index.mjs`)
- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/auth/demo-accounts`
- `POST /api/upload` (authenticated multipart upload to `/uploads/*`)
- `GET /api/houses` (public: returns only `accredited = 1 AND status = 'active'`)
- `GET /api/houses/:id` (house details + comments + accreditation logs)
- `GET /api/houses/:id/comments`, `POST /api/houses/:id/comments`
- `POST /api/houses/:id/report`
- `GET /api/owner/houses`, `POST /api/owner/houses`, `PUT /api/owner/houses/:id`
- `GET /api/admin/applications`, `POST /api/admin/houses/:id/decision`

### Seeded Accounts (Password: `csu2026`)
- **Admin:** `admin@carsu.edu.ph`
- **Owners (10 seeded from `BH NAMES.pdf`):** `nina@spotmybh.ph`, `juliever@spotmybh.ph`, `pj@spotmybh.ph`, `jules@spotmybh.ph`, `carlo@spotmybh.ph`, `maricel@spotmybh.ph`, `ramon@spotmybh.ph`, `jocelyn@spotmybh.ph`, `dante@spotmybh.ph`, `elena@spotmybh.ph`

---

## 6. Current Status & Verification Completed

- [x] Full-stack app scaffolded and Figma SVGs downloaded locally into `public/assets/figma/`
- [x] SQLite schema created and seeded with all 10 houses from `BH NAMES.pdf`
- [x] All 9 Figma student screens + responsive laptop/tablet layout implemented
- [x] Real interactive map (`RealCampusMap.tsx`) with Google Street/Satellite layers, OSM fallback, Live Google Maps Embed toggle, and Google Maps walking directions
- [x] Owner Portal: login/register, accreditation application wizard, photo & document uploads, click/drag map location picker, and editing of name/photos/location/prices/rooms
- [x] CSU Admin Portal: review queue, inspection scheduling, change requests, and accreditation badge approval
- [x] Student Comments: persistent comment submission and feed on every house detail view
- [x] `npx tsc --noEmit` and `npm run build` passed (`dist/assets/index-DYXiqfGz.js` 567.91 kB / 166.11 kB gzip)
- [x] API integration test verified: seeded houses, student comments, owner registration & submission (hidden until admin approval), owner edit, and admin approval

---

## 7. How to Run & Resume Work

### Start Locally
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173` (proxies `/api` and `/uploads` to `:3001`)
- Backend (Express): `http://localhost:3001`

### Production Build & Run
```bash
npx tsc --noEmit
npm run build
npm start
```

### Recommended Next Steps (If Continuing Later)
1. **Browser Visual QA:** Open `http://localhost:5173` in Chrome/DevTools across Mobile (`390×844`), Tablet (`768×1024`), and Laptop (`1440×900`) viewports to fine-tune spacing, map tilt framing, and photo uploads.
2. **Optional Official Google Maps JS SDK:** Currently uses Google Maps tiles + Live Google Embed + Google Maps Directions links with zero billing/key required. If you obtain a free-tier `VITE_GOOGLE_MAPS_API_KEY` later, you can plug `@googlemaps/js-api-loader` into `src/components/RealCampusMap.tsx`.
3. **Security & Dependency Polish:**
   - Upgrade `multer` from `1.4.5-lts.1` to `2.x` (`npm install multer@^2.0.0`).
   - Add an accreditation re-review flag when an already-accredited owner modifies accreditation-sensitive fields (name, location, or permit docs), per Section 16 rules in the MVP Plan PDF.
4. **Free Deployment:** Deploy as a single Node web service (`npm run build && npm start`) on Render, Railway, or Fly.io with a persistent disk mounted at `server/data` and `server/uploads` (or swap SQLite/uploads to free-tier Supabase/Turso/Cloudinary for stateless serverless hosting).
