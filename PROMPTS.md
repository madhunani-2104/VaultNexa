# AI-Assisted Development Log (`PROMPTS.md`)

This log documents genuine AI prompts, implemented solutions, mistakes caught during verification, corrections applied, and exact commit links in the private `TrustVault` repository.

---

### Entry 1 — 2026-12-09: Monorepo Initialization & Immutable Mongoose Schemas
- **Prompt Summary:** Establish the TrustVault monorepo (`client/` + `server/`), `.gitignore`, environment template, and Mongoose models (`User`, `Document`, `Share`, `AuditLog`, `AuditState`) with strict validation and immutability guards.
- **Generated Solution:** Created `User.js` (with `passwordHash` `select: false` and immutable `role`), `Document.js` (with query-level delete/update guards), `Share.js` (with partial unique index `{ documentId: 1, sharedWith: 1 }` for `revokedAt: null`), `AuditLog.js` (with pre-hooks blocking updates/deletes and unique `sequence` index), and `AuditState.js`.
- **Mistake & Correction:** `Document.js` blocks Mongoose query-level `deleteOne` (`pre(["deleteOne", ...])`), which would break explicit document deletion if invoked via `Document.deleteOne()`. Corrected `documentController.deleteDocument` to execute `Document.collection.deleteOne({ _id }, { session })` explicitly inside an audited MongoDB transaction.
- **Commit:** [17ede0719e09e9f51a32ab8eda1fd4fe08f1a651](https://github.com/poorna230/TrustVault/commit/17ede0719e09e9f51a32ab8eda1fd4fe08f1a651)

---

### Entry 2 — 2026-12-09: Authorization Gates (G1–G4), Sessions, & File Validation
- **Prompt Summary:** Implement server-side authentication (`bcrypt` + `express-session` with MongoDB store), magic-byte file upload validation, private Supabase Storage streaming without public URLs, and centralized authorization middleware enforcing G1–G4.
- **Generated Solution:** Implemented `authorizationService.js` (`authorizeDocumentAccess`), `fileValidation.js` (MIME + extension + magic-byte checks for PDF, PNG, JPEG, WebP, TXT, rejecting HTML/SVG/executables), `storageService.js` (private Supabase bucket streaming), and `app.js` (Helmet CSP, rate limiters, Express 5 SPA fallback).
- **Mistake & Correction:** Initially assumed `connect-mongo` v6 exported `MongoStore.create` on the default CommonJS export. Runtime verification (`node -e`) revealed `connect-mongo@6.0.0` exposes `MongoStore` as a named export (`const { MongoStore } = require("connect-mongo")`). Fixed the import in `server/app.js` and verified `createApp` loads cleanly.
- **Commit:** [609ce6d0bbea3fb8246c0c3f02113abfc4ff7802](https://github.com/poorna230/TrustVault/commit/609ce6d0bbea3fb8246c0c3f02113abfc4ff7802)

---

### Entry 3 — 2026-12-09: Tamper-Evident SHA-256 Hash-Chained Audit Trail (G5)
- **Prompt Summary:** Implement concurrency-safe, transactional SHA-256 hash-chained audit logging for all 8 required actions (`LOGIN`, `LOGOUT`, `UPLOAD`, `SHARE`, `REVOKE`, `VIEW`, `DOWNLOAD`, `DELETE`) plus full chain verification (`/api/audit/verify`).
- **Generated Solution:** Built `auditService.js` with `AuditState` singleton write-locking inside `session.withTransaction(...)` so concurrent operations serialize cleanly via MongoDB `WriteConflict` retries and maintain gap-free `sequence` numbers and unbroken `previousHash` -> `hash` links.
- **Mistake & Correction:** During code review of `auditController.listAuditLogs` and `documentController.getDashboardStats`, noticed that `.populate("documentId")` overwrites `entry.documentId` with `null` once a document has been deleted, causing `rawDocumentId` to become `null` and hiding deleted-document audit entries from their original owner. Replaced `.populate("documentId")` with a manual lookup `Map` over `Document.find(...)` and scoped owner queries by both active `Document` ownership and `UPLOAD` audit entries.
- **Commit:** [609ce6d0bbea3fb8246c0c3f02113abfc4ff7802](https://github.com/poorna230/TrustVault/commit/609ce6d0bbea3fb8246c0c3f02113abfc4ff7802)

---

### Entry 4 — 2026-12-09: Automated Security Gate & Concurrency Test Suite
- **Prompt Summary:** Write automated Jest + Supertest suites covering all 14 mandatory security test cases across G1–G5, magic-byte upload spoofing, session invalidation, tamper detection, and concurrent share/revoke races, plus a live deployment verification script.
- **Generated Solution:** Added `server/tests/unitSecurity.test.js` (10 passing unit + schema tests), `server/tests/securityGates.test.js` (Supertest G1–G5 integration suite), and `server/scripts/verifyLive.js` for end-to-end verification against deployed HTTPS URLs.
- **Mistake & Correction:** Attempted to install `mongodb-memory-server` as a devDependency, which stalled downloading binaries and would bloat Render Free build times. Removed it and aligned `securityGates.test.js` to execute directly against `TEST_MONGODB_URI` (MongoDB Atlas replica set) so real ACID transactions are tested without faking transaction semantics.
- **Commit:** [1211628461326723ef4a87212896d737283eb994](https://github.com/poorna230/TrustVault/commit/1211628461326723ef4a87212896d737283eb994)

---

### Entry 5 — 2026-12-09: React SaaS Security Dashboard & ESLint Fixes
- **Prompt Summary:** Build the responsive Navy/White/Subtle-Purple TrustVault frontend in React + Vite + Tailwind CSS covering Dashboard, My Documents, Shared With Me, Document Viewer, Share/Revoke Modal, and Audit Trail Ledger.
- **Generated Solution:** Implemented `AuthContext`, `ToastContext`, `Layout`, `UploadModal`, `ShareModal`, `DocumentViewerModal` (using authenticated `blob:` streaming), `ConfirmDialog`, and all 6 routes/pages wired to the Express API.
- **Mistake & Correction:** Initial `npm run lint` failed with 8 ESLint errors from React 19 `react-hooks/set-state-in-effect` and `react-refresh/only-export-components`. Extracted `useAuth.js` and `useToast.js` hook modules and refactored `useEffect` data-loading hooks to use promise chains with cleanup cancellation flags; re-ran `npm run lint` and `vite build` cleanly with zero errors.
- **Commit:** [cf94fa5eb6f41f6d6949fb28ac77db8a3cd3cbe1](https://github.com/poorna230/TrustVault/commit/cf94fa5eb6f41f6d6949fb28ac77db8a3cd3cbe1)

---

### Entry 6 — 2026-12-09: Threat Model, API/Database Reference, and Render Blueprint
- **Prompt Summary:** Document the complete threat-to-mitigation-to-test mapping (`THREATS.md`), API endpoints (`API.md`), MongoDB schemas and indexes (`DATABASE.md`), Render blueprint (`render.yaml`), and `README.md`.
- **Generated Solution:** Authored full documentation including the G5 architectural limitation regarding privileged MongoDB administrators capable of rewriting the full chain without an external cryptographic anchor.
- **Commit:** [a113b279e4f9b6fb885008d698419dc2b23c7a54](https://github.com/poorna230/TrustVault/commit/a113b279e4f9b6fb885008d698419dc2b23c7a54)
