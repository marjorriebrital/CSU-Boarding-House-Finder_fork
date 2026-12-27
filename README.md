# CSU Boarding House Finder

A mobile-first (and tablet/laptop responsive) full-stack web application for **Caraga State University (CSU) — Ampayon, Butuan City**, designed from the [CSU Boarding House Finder MVP Plan.pdf](./CSU%20Boarding%20House%20Finder%20MVP%20Plan.pdf) and styled after the Figma app UI. Demo listings, owners, contact details, accreditation states, and illustrations are fictional and unverified; they are disabled by default and must never be represented as real listings.

## Application Stack
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Icons:** Solar Bold Icons (`@iconify/react` + `@iconify-json/solar`)
- **Real Map:** Leaflet interactive map centered on Caraga State University (`8.9565, 125.5964`) with Google Maps street/satellite layers, live Google Maps Embed view, and Google Maps walking directions
- **Backend & Database:** Node.js 22+ + Express + built-in `node:sqlite` + Multer 2.x; listing photos are public media while accreditation documents require owner/admin authorization

## Running Locally
```bash
npm install
npm run dev
```
- **Student & Owner App:** `http://localhost:5173`
- **API Server:** `http://localhost:3001`

Local development starts without demo listings or demo accounts. To explicitly enable demo fixtures for local testing, set the flag before starting the server:
```powershell
$env:ENABLE_DEMO_DATA='true'
npm run dev
```
Restart without the flag to disable demo fixtures. Demo data is always disabled in production, even if the flag is set.

Production mode (serves built `dist/` + API on port `3001`):
```bash
npm run build
npm start
```

Production requires absolute paths on persistent storage:
```text
NODE_ENV=production
CSU_DATA_DIR=<persistent path for the SQLite database>
CSU_UPLOADS_DIR=<persistent path for uploaded photos and documents>
```

Terminate TLS at a trusted HTTPS reverse proxy that forwards `X-Forwarded-Proto: https`. The production server rejects non-HTTPS requests except its health check. Keep SQLite on one app instance and back up the database together with uploads. Do not commit credentials or secrets to `.env` files.

Create or rotate an admin account through the one-time `npm run create-admin` command using `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment secrets (password must be at least 12 characters). The command refuses to promote a demo account or a non-admin account.

## Recommended Hosting: Render

The included [render.yaml](./render.yaml) configures a free, single-instance Node.js web service with HTTPS and the production build. This is for demos only: Render free services can spin down after inactivity, and their filesystem is ephemeral. SQLite data and uploaded photos/documents can be lost when the service spins down, restarts, or redeploys. Do not use this free deployment for real owner accounts or listings that must persist. Render's persistent disks require a paid web-service plan; deployments can still briefly interrupt service. Keep SQLite on one instance, back up the database and uploads, and do not add replicas or autoscaling without migrating to shared production storage.

To deploy, connect this repository to Render and create a Blueprint from `render.yaml`. Set the prompted `ADMIN_EMAIL` and `ADMIN_PASSWORD` secrets; the initial deploy hook provisions the administrator. The service uses Render's provided `PORT`; `/api/health` is the health check. Never set `ENABLE_DEMO_DATA=true` in production.

## Local Demo Accounts (Development Only)

When `ENABLE_DEMO_DATA=true` is explicitly set in local development, the portal shows sample accounts that can sign in without a shared password. These accounts and listings are fictional/sample data, even when their names are based on the provided PDF. Do not use the sample accreditation status or contact details as evidence of a real owner or available room.

- **CSU Accreditation Office (Admin):** `admin@carsu.edu.ph`
- **Sample owners:** `nina@spotmybh.ph`, `juliever@spotmybh.ph`, `pj@spotmybh.ph`, `jules@spotmybh.ph`, `carlo@spotmybh.ph`, `maricel@spotmybh.ph`, `ramon@spotmybh.ph`, `jocelyn@spotmybh.ph`, `dante@spotmybh.ph`, `elena@spotmybh.ph`

The demo-account directory, demo sign-in, and seeded records are disabled in production. Existing demo rows are marked as demo and hidden from production users without deleting data. Production code ignores `ENABLE_DEMO_DATA`.

## Live Owner Onboarding

Real owners must register their own accounts and submit current listing information, real photos, and applicable permits/clearances. CSU admins should verify the owner and documents before granting accreditation; only approved active listings are visible to students. Price and room-availability edits take effect immediately, while changes to an accredited listing's name, address/map pin, or documents return it to CSU review and temporarily remove its accredited listing from student search.

Owner hide/restore is reversible. Permanent deletion is admin-only, requires typing the listing name, and removes related records such as comments and reports.

## Validation Before Launch

Run `npx tsc --noEmit`, `npm run build`, and `npm test`. Then exercise owner registration, document access from a second account, admin review/deletion, photo uploads, HTTPS, persistent-volume restart, and responsive map behavior on actual devices. Replace every sample listing with owner-submitted and CSU-verified data before inviting students.
