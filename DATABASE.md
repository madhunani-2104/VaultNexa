# VaultNexa Database Schemas & Indexes

VaultNexa uses MongoDB Atlas M0 with Mongoose schemas and multi-document ACID transactions.

## Collections

### 1. `users` (`server/models/User.js`)
| Field | Type | Constraints |
|---|---|---|
| `name` | String | Required, trimmed, 2â€“100 chars |
| `email` | String | Required, unique, lowercase, trimmed, max 254 chars |
| `passwordHash` | String | Required, `select: false` (bcrypt cost 12) |
| `role` | String | Enum `["user", "admin"]`, default `"user"`, immutable |
| `createdAt` | Date | Auto-generated |

**Indexes:**
- `{ email: 1 }` (`unique: true`)

### 2. `documents` (`server/models/Document.js`)
| Field | Type | Constraints |
|---|---|---|
| `ownerId` | ObjectId (`User`) | Required, immutable |
| `originalName` | String | Required, trimmed, max 255 chars |
| `storageKey` | String | Required, unique, immutable, max 512 chars |
| `mimeType` | String | Required, max 255 chars |
| `size` | Number | Required, 1 byte to 25 MB (app upload limit 10 MB) |
| `createdAt` | Date | Auto-generated |

**Indexes:**
- `{ ownerId: 1 }`
- `{ storageKey: 1 }` (`unique: true`)
- `{ ownerId: 1, createdAt: -1 }`

### 3. `shares` (`server/models/Share.js`)
| Field | Type | Constraints |
|---|---|---|
| `documentId` | ObjectId (`Document`) | Required, immutable |
| `ownerId` | ObjectId (`User`) | Required, immutable |
| `sharedWith` | ObjectId (`User`) | Required, immutable |
| `permission` | String | Enum `["VIEW", "DOWNLOAD"]`, required |
| `revokedAt` | Date / null | Default `null` |
| `createdAt` | Date | Auto-generated |

**Indexes:**
- `{ documentId: 1, sharedWith: 1 }` (`unique: true`, `partialFilterExpression: { revokedAt: null }`) â€” prevents duplicate active shares while preserving historical revoked share records.
- `{ sharedWith: 1, revokedAt: 1, createdAt: -1 }` â€” optimizes `Shared With Me` queries.
- `{ revokedAt: 1 }`, `{ documentId: 1 }`, `{ ownerId: 1 }`.

### 4. `auditlogs` (`server/models/AuditLog.js`)
| Field | Type | Constraints |
|---|---|---|
| `actorId` | ObjectId (`User`) | Required, immutable |
| `action` | String | Enum `LOGIN`, `LOGOUT`, `UPLOAD`, `SHARE`, `REVOKE`, `VIEW`, `DOWNLOAD`, `DELETE`, immutable |
| `documentId` | ObjectId (`Document`) / null | Immutable |
| `timestamp` | Date | Required, immutable |
| `sequence` | Number | Required, min 1, immutable |
| `previousHash` | String | 64-char lowercase hex SHA-256, immutable |
| `hash` | String | 64-char lowercase hex SHA-256, immutable |

**Indexes:**
- `{ sequence: 1 }` (`unique: true`)
- `{ documentId: 1, sequence: 1 }`

**Application Immutability Guards:**
- Mongoose `pre` hooks reject `updateOne`, `updateMany`, `findOneAndUpdate`, `replaceOne`, `deleteOne`, `deleteMany`, `findOneAndDelete`, and `findByIdAndDelete`.

### 5. `auditstates` (`server/models/AuditState.js`)
Singleton sequence & tail-hash anchor (`_id: "global"`) updated inside every audit transaction so concurrent requests serialize via MongoDB document locking and `WriteConflict` retries.

### 6. `sessions` (managed by `connect-mongo`)
Stores serialized `express-session` state with automatic TTL expiration so server restarts or horizontal scaling never lose or leak in-memory session state.
