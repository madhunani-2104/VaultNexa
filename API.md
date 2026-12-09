# VaultNexa API Documentation

All endpoints are rooted under `/api`. Authentication uses `httpOnly`, `SameSite=Lax` session cookies (`tv.sid`) backed by MongoDB (`sessions` collection).

## Health

### `GET /api/health`
- **Auth**: Public
- **Response `200` / `503`**:
  ```json
  {
    "status": "ok",
    "service": "VaultNexa API",
    "database": "connected",
    "timestamp": "2026-12-09T10:00:00.000Z"
  }
  ```

## Authentication

### `POST /api/auth/register`
- **Auth**: Public (rate-limited)
- **Body**: `{ "name": "Alice", "email": "alice@example.com", "password": "Password123" }`
- **Validation**: `name` 2â€“100 chars, valid `email`, `password` 8â€“128 chars containing letters and digits.
- **Responses**: `201` `{ user }`, `400` validation error, `409` duplicate email.

### `POST /api/auth/login`
- **Auth**: Public (rate-limited)
- **Body**: `{ "email": "alice@example.com", "password": "Password123" }`
- **Side Effects**: Regenerates session ID, stores session in MongoDB, appends 1 `LOGIN` audit record.
- **Responses**: `200` `{ user }`, `401` invalid credentials.

### `POST /api/auth/logout`
- **Auth**: Required
- **Side Effects**: Appends 1 `LOGOUT` audit record, destroys MongoDB session, clears `tv.sid` cookie.
- **Responses**: `200` `{ message }`, `401` unauthenticated.

### `GET /api/auth/me`
- **Auth**: Required
- **Responses**: `200` `{ user }`, `401` unauthenticated/invalid session.

## Documents

### `GET /api/documents/dashboard/stats`
- **Auth**: Required
- **Response `200`**: `{ stats: { myDocumentsCount, sharedWithMeCount, activeSharesCount, auditEventsCount }, recentDocuments, recentAudit }`.

### `GET /api/documents`
- **Auth**: Required
- **Response `200`**: `{ documents: [...] }` owned by the current user (includes `activeShareCount`; never includes `storageKey`).

### `GET /api/documents/shared`
- **Auth**: Required
- **Response `200`**: `{ documents: [{ shareId, permission, sharedAt, document, owner }] }` for active (`revokedAt: null`) shares targeting the current user.

### `POST /api/documents`
- **Auth**: Required
- **Content-Type**: `multipart/form-data` (`file` field)
- **Validation**: PDF, PNG, JPEG, WebP, or UTF-8 TXT up to 10 MB; verified by MIME type, file extension, and magic bytes.
- **Side Effects**: Uploads to private Supabase Storage, creates `Document` + 1 `UPLOAD` audit record in a MongoDB transaction.
- **Responses**: `201` `{ document }`, `400` validation failure.

### `GET /api/documents/:id`
- **Auth**: Required (Owner or active Share recipient)
- **Responses**: `200` `{ document }` with caller `permission`, `400` invalid ID, `403` unauthorized, `404` not found.

### `GET /api/documents/:id/view`
- **Auth**: Required (Owner, `VIEW`, or `DOWNLOAD` share)
- **Headers**: `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.
- **Side Effects**: Streams file bytes from private storage through backend and appends 1 `VIEW` audit record.
- **Responses**: `200` binary stream, `403` unauthorized/revoked, `404` not found.

### `GET /api/documents/:id/download`
- **Auth**: Required (Owner or `DOWNLOAD` share; `VIEW`-only users receive `403`)
- **Headers**: `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.
- **Side Effects**: Streams file bytes from private storage and appends 1 `DOWNLOAD` audit record.
- **Responses**: `200` binary stream, `403` denied, `404` not found.

### `DELETE /api/documents/:id`
- **Auth**: Required (Owner or `admin`)
- **Side Effects**: Transactionally revokes active shares, deletes `Document`, appends 1 `DELETE` audit record, and removes object from Supabase Storage.
- **Responses**: `200` `{ message }`, `403` forbidden, `404` not found.

## Sharing & Revocation

### `GET /api/documents/:id/shares`
- **Auth**: Required (Owner or `admin`)
- **Response `200`**: `{ shares: [...] }` (active and revoked history).

### `POST /api/documents/:id/shares`
- **Auth**: Required (Owner or `admin`)
- **Body**: `{ "recipientEmail": "bob@example.com", "permission": "VIEW" | "DOWNLOAD" }`
- **Side Effects**: Creates or updates active `Share` + appends 1 `SHARE` audit record inside a MongoDB transaction.
- **Responses**: `201` created, `200` permission updated, `400` self-share/validation error, `403` non-owner, `404` recipient or document not found, `409` duplicate identical share.

### `DELETE /api/documents/:id/shares/:shareId` (and `POST /api/shares/:shareId/revoke`)
- **Auth**: Required (Owner or `admin`)
- **Side Effects**: Sets `revokedAt = new Date()` + appends 1 `REVOKE` audit record in a MongoDB transaction.
- **Responses**: `200` `{ message, share }`, `403` non-owner, `404` not found, `409` already revoked.

## Audit Logs

### `GET /api/audit`
- **Auth**: Required (Scoped to user's own auth events + documents owned/uploaded by user; `admin` sees all)
- **Query Params**: `page`, `limit` (max 100), `action`, `documentId`
- **Response `200`**: `{ logs, pagination }`.

### `GET /api/audit/verify`
- **Auth**: Required
- **Response `200`**:
  ```json
  {
    "valid": true,
    "totalEntries": 12,
    "verifiedEntries": 12,
    "brokenAtSequence": null,
    "reason": null,
    "latestHash": "<64-char sha256 hex>",
    "checkedAt": "2026-12-09T10:05:00.000Z"
  }
  ```
