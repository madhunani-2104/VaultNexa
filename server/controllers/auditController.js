const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const Document = require("../models/Document");
const { verifyAuditChain } = require("../services/auditService");

const ALLOWED_ACTIONS = new Set([
  "LOGIN",
  "LOGOUT",
  "UPLOAD",
  "SHARE",
  "REVOKE",
  "VIEW",
  "DOWNLOAD",
  "DELETE",
]);

async function listAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const actionFilter = req.query.action
      ? String(req.query.action).toUpperCase().trim()
      : null;
    const documentIdFilter = req.query.documentId
      ? String(req.query.documentId).trim()
      : null;

    if (actionFilter && !ALLOWED_ACTIONS.has(actionFilter)) {
      return res.status(400).json({ error: "Invalid audit action filter" });
    }

    if (
      documentIdFilter &&
      !mongoose.Types.ObjectId.isValid(documentIdFilter)
    ) {
      return res.status(400).json({ error: "Invalid documentId filter" });
    }

    let scopeQuery = {};
    if (req.user.role !== "admin") {
      const [currentDocs, uploadedLogs] = await Promise.all([
        Document.find({ ownerId: req.user._id }).select("_id").lean(),
        AuditLog.find({
          action: "UPLOAD",
          actorId: req.user._id,
          documentId: { $ne: null },
        })
          .select("documentId")
          .lean(),
      ]);

      const ownedDocIds = Array.from(
        new Set([
          ...currentDocs.map((d) => String(d._id)),
          ...uploadedLogs.map((l) => String(l.documentId)),
        ]),
      ).map((id) => new mongoose.Types.ObjectId(id));

      scopeQuery = {
        $or: [
          { documentId: { $in: ownedDocIds } },
          { documentId: null, actorId: req.user._id },
        ],
      };
    }

    const query = { ...scopeQuery };
    if (actionFilter) {
      query.action = actionFilter;
    }
    if (documentIdFilter) {
      const targetId = new mongoose.Types.ObjectId(documentIdFilter);
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { documentId: targetId }];
        delete query.$or;
      } else {
        query.documentId = targetId;
      }
    }

    const [total, rawLogs] = await Promise.all([
      AuditLog.countDocuments(query),
      AuditLog.find(query)
        .sort({ sequence: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("actorId", "name email role")
        .lean(),
    ]);

    const docIds = Array.from(
      new Set(
        rawLogs
          .filter((entry) => entry.documentId)
          .map((entry) => String(entry.documentId)),
      ),
    );
    const existingDocs = docIds.length
      ? await Document.find({ _id: { $in: docIds } })
          .select("originalName mimeType")
          .lean()
      : [];
    const docMap = new Map(existingDocs.map((d) => [String(d._id), d]));

    return res.status(200).json({
      logs: rawLogs.map((entry) => {
        const rawDocId = entry.documentId ? String(entry.documentId) : null;
        const docInfo = rawDocId ? docMap.get(rawDocId) : null;
        return {
          id: String(entry._id),
          sequence: entry.sequence,
          action: entry.action,
          timestamp: entry.timestamp,
          previousHash: entry.previousHash,
          hash: entry.hash,
          rawDocumentId: rawDocId,
          actor: entry.actorId
            ? {
                id: String(entry.actorId._id),
                name: entry.actorId.name,
                email: entry.actorId.email,
                role: entry.actorId.role,
              }
            : null,
          document: docInfo
            ? {
                id: String(docInfo._id),
                originalName: docInfo.originalName,
                mimeType: docInfo.mimeType,
              }
            : null,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyIntegrity(req, res, next) {
  try {
    const result = await verifyAuditChain();
    return res.status(200).json({
      ...result,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAuditLogs,
  verifyIntegrity,
};
