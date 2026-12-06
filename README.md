# CSU Boarding House Finder

A mobile-first (and tablet/laptop responsive) full-stack web application for **Caraga State University (CSU) — Ampayon, Butuan City**, designed from the [CSU Boarding House Finder MVP Plan.pdf](./CSU%20Boarding%20House%20Finder%20MVP%20Plan.pdf), seeded with the 10 boarding houses from [BH NAMES.pdf](./BH%20NAMES.pdf), and styled after the Figma app UI.

## 100% Free Tech Stack
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Icons:** Solar Bold Icons (`@iconify/react` + `@iconify-json/solar`)
- **Real Map:** Leaflet interactive map centered on Caraga State University (`8.9565, 125.5964`) with Google Maps street/satellite layers, live Google Maps Embed view, and Google Maps walking directions
- **Backend & Database:** Node.js + Express + built-in `node:sqlite` (`server/data/csu_bh_finder.sqlite`) + `multer` local photo/document uploads (`server/uploads/`)

## Running Locally
```bash
npm install
npm run dev
```
- **Student & Owner App:** `http://localhost:5173`
- **API Server:** `http://localhost:3001`

Production mode (serves built `dist/` + API on port `3001`):
```bash
npm run build
npm start
```

## Demo Accounts (Password: `csu2026`)
- **CSU Accreditation Office (Admin):** `admin@carsu.edu.ph`
- **Seeded Owners (from `BH NAMES.pdf`):** `nina@spotmybh.ph`, `juliever@spotmybh.ph`, `pj@spotmybh.ph`, `jules@spotmybh.ph`, `carlo@spotmybh.ph`, `maricel@spotmybh.ph`, `ramon@spotmybh.ph`, `jocelyn@spotmybh.ph`, `dante@spotmybh.ph`, `elena@spotmybh.ph` (or register any new owner account in the Owner Portal).
