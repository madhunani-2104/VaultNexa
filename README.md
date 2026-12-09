# TrustVault — Secure Document Sharing Platform

TrustVault is a full-stack, security-first document sharing platform built for the **Snovasys Fresher Hiring Challenge 2026**. It enforces server-side authorization on every document operation, stores files in a private Supabase Storage bucket with zero public URLs, persists sessions and metadata in MongoDB Atlas, and records all security-relevant actions in a SHA-256 hash-chained audit ledger.

## Core Features

- **Authentication & Server-Side Sessions:** Registration and login with `bcrypt` (cost 12), session fixation protection (`session.regenerate`), and persistent MongoDB-backed sessions (`connect-mongo`) invalidated on logout.
- **Private Document Vault:** Upload PDF, PNG, JPEG, WebP, and UTF-8 TXT files (up to 10 MB) validated by MIME type, extension, and binary file signature (magic bytes) before storage under UUID keys in a private Supabase Storage bucket.
- **Granular Access Control (`VIEW` vs `DOWNLOAD`):** Share documents with registered users by email. `VIEW` users can preview documents through authenticated backend streaming (`inline`) and are blocked (`403`) from downloading. `DOWNLOAD` users can both view and download (`attachment`).
- **Immediate Revocation & Owner-Only Management:** Only document owners (or admins) can share, view recipient lists, revoke shares, or delete documents. Revocation takes effect immediately on the next request—even on previously used document references.
- **Tamper-Evident Audit Trail (G5):** Records `LOGIN`, `LOGOUT`, `UPLOAD`, `SHARE`, `REVOKE`, `VIEW`, `DOWNLOAD`, and `DELETE` with actor, action, document ID, timestamp, sequential `sequence`, `previousHash`, and SHA-256 `hash` inside MongoDB ACID transactions, with live chain verification (`/api/audit/verify`).

## Architecture

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons (`client/`)
- **Backend:** Node.js, Express 5, Mongoose, Multer, Helmet, express-rate-limit, express-validator (`server/`)
- **Database:** MongoDB Atlas M0 (`users`, `documents`, `shares`, `auditlogs`, `auditstates`, `sessions`)
- **File Storage:** Supabase Private Storage (`@supabase/supabase-js` server-side only)
- **Single-Origin Deployment:** Express serves the compiled React SPA (`client/dist`) and `/api/*` endpoints together on Render Free Web Service.

## Documentation

- [API Documentation](API.md)
- [Database Schemas & Indexes](DATABASE.md)
- [Threat Model & Security Gates](THREATS.md)
- [AI-Assisted Development Log](PROMPTS.md)

## Environment Configuration

Copy `server/.env.example` to `server/.env` and supply real credentials (never commit `.env` files):

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
SESSION_SECRET=<random-secret-at-least-32-chars>
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/trustvault?retryWrites=true&w=majority
TEST_MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/trustvault_test?retryWrites=true&w=majority
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
SUPABASE_BUCKET=trustvault-private
```

## Local Development & Testing

```bash
# Install dependencies
npm install
npm install --prefix server
npm install --prefix client

# Run development servers
npm run dev

# Build frontend
npm run build

# Run automated security & model tests (requires TEST_MONGODB_URI for integration suite)
npm test
```

## Render Deployment

`render.yaml` configures a single Render Free Node web service:
- **Build Command:** `npm install && npm install --prefix server && npm install --prefix client && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
