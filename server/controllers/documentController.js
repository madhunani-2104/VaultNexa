const Document = require("../models/Document");
const Share = require("../models/Share");
const AuditLog = require("../models/AuditLog");
const User = require("../models/User");
const {
  validateUploadedFile,
  generateStorageKey,
} = require("../utils/fileValidation");
const {
  uploadObject,
  downloadObject,
  deleteObject,
} = require("../services/storageService");
const {
  withTransaction,
  appendAuditEntry,
  recordAuditEvent,
} = require("../services/auditService");
const { authorizeDocumentAccess } = require("../services/authorizationService");

function sanitizeDocument(doc, extra = {}) {
  return {
    id: String(doc._id),
    ownerId: String(doc.ownerId),
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    createdAt: doc.createdAt,
    ...extra,
  };
}

function buildContentDisposition(dispositionType, filename) {
  const asciiFallback = String(filename || "document")
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\;\r\n]/g, "_");
  const encoded = encodeURIComponent(String(filename || "document"));
  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

async function uploadDocument(req, res, next) {
  let uploadedKey = null;
  try {
    const validation = validateUploadedFile(req.file);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const storageKey = generateStorageKey(
      req.user._id,
      validation.canonicalExt,
    );

    await uploadObject({
      storageKey,
      buffer: req.file.buffer,
      mimeType: validation.mimeType,
    });
    uploadedKey = storageKey;

    const createdDoc = await withTransaction(async (session) => {
      const [doc] = await Document.create(
        [
          {
            ownerId: req.user._id,
            originalName: validation.originalName,
            storageKey,
            mimeType: validation.mimeType,
            size: validation.size,
          },
        ],
        { session },
      );

      await appendAuditEntry(
        {
          actorId: req.user._id,
          action: "UPLOAD",
          documentId: doc._id,
        },
        session,
      );

      return doc;
    });

    return res.status(201).json({
      document: sanitizeDocument(createdDoc, { activeShareCount: 0 }),
    });
  } catch (err) {
    if (uploadedKey) {
      try {
        await deleteObject(uploadedKey);
      } catch (cleanupErr) {
        console.error(
          "Orphaned object cleanup failed after upload error:",
          cleanupErr.message,
        );
      }
    }
    return next(err);
  }
}

async function listMyDocuments(req, res, next) {
  try {
    const docs = await Document.find({ ownerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const docIds = docs.map((d) => d._id);
    const shareCounts = await Share.aggregate([
      { $match: { documentId: { $in: docIds }, revokedAt: null } },
      { $group: { _id: "$documentId", count: { $sum: 1 } } },
    ]);

    const countMap = new Map(
      shareCounts.map((item) => [String(item._id), item.count]),
    );

    return res.status(200).json({
      documents: docs.map((doc) =>
        sanitizeDocument(doc, {
          activeShareCount: countMap.get(String(doc._id)) || 0,
        }),
      ),
    });
  } catch (err) {
    return next(err);
  }
}

async function listSharedWithMe(req, res, next) {
  try {
    const shares = await Share.find({
      sharedWith: req.user._id,
      revokedAt: null,
    })
      .sort({ createdAt: -1 })
      .populate("documentId", "ownerId originalName mimeType size createdAt")
      .populate("ownerId", "name email")
      .lean();

    const items = shares
      .filter((s) => s.documentId)
      .map((s) => ({
        shareId: String(s._id),
        permission: s.permission,
        sharedAt: s.createdAt,
        document: sanitizeDocument(s.documentId),
        owner: s.ownerId
          ? {
              id: String(s.ownerId._id),
              name: s.ownerId.name,
              email: s.ownerId.email,
            }
          : null,
      }));

    return res.status(200).json({ documents: items });
  } catch (err) {
    return next(err);
  }
}

async function getDocumentMetadata(req, res, next) {
  try {
    const access = await authorizeDocumentAccess(
      req.user,
      req.params.id,
      "VIEW",
    );

    const owner = await User.findById(access.document.ownerId)
      .select("name email")
      .lean();

    let activeShareCount = 0;
    if (access.isOwner || req.user.role === "admin") {
      activeShareCount = await Share.countDocuments({
        documentId: access.document._id,
        revokedAt: null,
      });
    }

    return res.status(200).json({
      document: sanitizeDocument(access.document, {
        permission: access.permission,
        isOwner: access.isOwner,
        activeShareCount,
        owner: owner
          ? { id: String(owner._id), name: owner.name, email: owner.email }
          : null,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function viewDocument(req, res, next) {
  try {
    const access = await authorizeDocumentAccess(
      req.user,
      req.params.id,
      "VIEW",
    );

    const fileBuffer = await downloadObject(access.document.storageKey);

    await recordAuditEvent({
      actorId: req.user._id,
      action: "VIEW",
      documentId: access.document._id,
    });

    res.setHeader("Content-Type", access.document.mimeType);
    res.setHeader(
      "Content-Disposition",
      buildContentDisposition("inline", access.document.originalName),
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    res.setHeader("Pragma", "no-cache");

    return res.status(200).send(fileBuffer);
  } catch (err) {
    return next(err);
  }
}

async function downloadDocument(req, res, next) {
  try {
    const access = await authorizeDocumentAccess(
      req.user,
      req.params.id,
      "DOWNLOAD",
    );

    const fileBuffer = await downloadObject(access.document.storageKey);

    await recordAuditEvent({
      actorId: req.user._id,
      action: "DOWNLOAD",
      documentId: access.document._id,
    });

    res.setHeader("Content-Type", access.document.mimeType);
    res.setHeader(
      "Content-Disposition",
      buildContentDisposition("attachment", access.document.originalName),
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    res.setHeader("Pragma", "no-cache");

    return res.status(200).send(fileBuffer);
  } catch (err) {
    return next(err);
  }
}

async function deleteDocument(req, res, next) {
  try {
    const access = await authorizeDocumentAccess(
      req.user,
      req.params.id,
      "MANAGE",
    );

    await withTransaction(async (session) => {
      await Share.updateMany(
        { documentId: access.document._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
        { session },
      );

      // Explicit audited delete bypassing Mongoose query-level delete guard
      await Document.collection.deleteOne(
        { _id: access.document._id },
        { session },
      );

      await appendAuditEntry(
        {
          actorId: req.user._id,
          action: "DELETE",
          documentId: access.document._id,
        },
        session,
      );
    });

    try {
      await deleteObject(access.document.storageKey);
    } catch (storageErr) {
      console.error(
        "Storage object delete failed after DB commit:",
        storageErr.message,
      );
    }

    return res.status(200).json({ message: "Document deleted permanently" });
  } catch (err) {
    return next(err);
  }
}

async function getDashboardStats(req, res, next) {
  try {
    const [myDocs, sharedCount, activeSharesGiven] = await Promise.all([
      Document.find({ ownerId: req.user._id })
        .sort({ createdAt: -1 })
        .lean(),
      Share.countDocuments({ sharedWith: req.user._id, revokedAt: null }),
      Share.countDocuments({ ownerId: req.user._id, revokedAt: null }),
    ]);

    const uploadedLogs = await AuditLog.find({
      action: "UPLOAD",
      actorId: req.user._id,
      documentId: { $ne: null },
    })
      .select("documentId")
      .lean();

    const ownedDocIdSet = new Set([
      ...myDocs.map((d) => String(d._id)),
      ...uploadedLogs.map((l) => String(l.documentId)),
    ]);

    const auditScopeQuery =
      req.user.role === "admin"
        ? {}
        : {
            $or: [
              { documentId: { $in: Array.from(ownedDocIdSet) } },
              { documentId: null, actorId: req.user._id },
            ],
          };

    const [auditCount, recentAudit] = await Promise.all([
      AuditLog.countDocuments(auditScopeQuery),
      AuditLog.find(auditScopeQuery)
        .sort({ sequence: -1 })
        .limit(6)
        .populate("actorId", "name email")
        .lean(),
    ]);

    const recentDocMap = new Map(myDocs.map((d) => [String(d._id), d]));

    return res.status(200).json({
      stats: {
        myDocumentsCount: myDocs.length,
        sharedWithMeCount: sharedCount,
        activeSharesCount: activeSharesGiven,
        auditEventsCount: auditCount,
      },
      recentDocuments: myDocs.slice(0, 5).map((doc) => sanitizeDocument(doc)),
      recentAudit: recentAudit.map((entry) => {
        const rawDocId = entry.documentId ? String(entry.documentId) : null;
        const docInfo = rawDocId ? recentDocMap.get(rawDocId) : null;
        return {
          id: String(entry._id),
          sequence: entry.sequence,
          action: entry.action,
          timestamp: entry.timestamp,
          hash: entry.hash,
          previousHash: entry.previousHash,
          rawDocumentId: rawDocId,
          actor: entry.actorId
            ? {
                id: String(entry.actorId._id),
                name: entry.actorId.name,
                email: entry.actorId.email,
              }
            : null,
          document: docInfo
            ? {
                id: String(docInfo._id),
                originalName: docInfo.originalName,
              }
            : null,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  uploadDocument,
  listMyDocuments,
  listSharedWithMe,
  getDocumentMetadata,
  viewDocument,
  downloadDocument,
  deleteDocument,
  getDashboardStats,
};
