const Share = require("../models/Share");
const User = require("../models/User");
const {
  authorizeDocumentAccess,
  assertValidObjectId,
  createHttpError,
} = require("../services/authorizationService");
const {
  withTransaction,
  appendAuditEntry,
} = require("../services/auditService");

function formatShare(share, recipient) {
  return {
    id: String(share._id),
    documentId: String(share.documentId),
    permission: share.permission,
    revokedAt: share.revokedAt,
    createdAt: share.createdAt,
    recipient: recipient
      ? {
          id: String(recipient._id),
          name: recipient.name,
          email: recipient.email,
        }
      : null,
  };
}

async function listDocumentShares(req, res, next) {
  try {
    const access = await authorizeDocumentAccess(
      req.user,
      req.params.id,
      "MANAGE",
    );

    const shares = await Share.find({ documentId: access.document._id })
      .sort({ createdAt: -1 })
      .populate("sharedWith", "name email")
      .lean();

    return res.status(200).json({
      shares: shares.map((s) => formatShare(s, s.sharedWith)),
    });
  } catch (err) {
    return next(err);
  }
}

async function shareDocument(req, res, next) {
  try {
    const access = await authorizeDocumentAccess(
      req.user,
      req.params.id,
      "MANAGE",
    );

    const recipientEmail = String(req.body.recipientEmail || "")
      .trim()
      .toLowerCase();
    const permission = String(req.body.permission || "").trim().toUpperCase();

    const recipient = await User.findOne({ email: recipientEmail })
      .select("_id name email")
      .lean();

    if (!recipient) {
      return res
        .status(404)
        .json({ error: "No registered user found with that email address" });
    }

    if (String(recipient._id) === String(access.document.ownerId)) {
      return res
        .status(400)
        .json({ error: "Cannot share a document with its owner" });
    }

    const result = await withTransaction(async (session) => {
      const existing = await Share.findOne({
        documentId: access.document._id,
        sharedWith: recipient._id,
        revokedAt: null,
      }).session(session);

      if (existing) {
        if (existing.permission === permission) {
          throw createHttpError(
            409,
            "Document is already shared with this user at the selected permission",
          );
        }
        existing.permission = permission;
        await existing.save({ session });
        await appendAuditEntry(
          {
            actorId: req.user._id,
            action: "SHARE",
            documentId: access.document._id,
          },
          session,
        );
        return { share: existing, status: 200 };
      }

      const [created] = await Share.create(
        [
          {
            documentId: access.document._id,
            ownerId: access.document.ownerId,
            sharedWith: recipient._id,
            permission,
            revokedAt: null,
          },
        ],
        { session },
      );

      await appendAuditEntry(
        {
          actorId: req.user._id,
          action: "SHARE",
          documentId: access.document._id,
        },
        session,
      );

      return { share: created, status: 201 };
    });

    return res.status(result.status).json({
      share: formatShare(result.share, recipient),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error: "Document is already actively shared with this user",
      });
    }
    return next(err);
  }
}

async function revokeShare(req, res, next) {
  try {
    const { shareId, id: documentIdParam } = req.params;
    assertValidObjectId(shareId, "share ID");

    const existingShare = await Share.findById(shareId).lean();
    if (!existingShare) {
      return res.status(404).json({ error: "Share record not found" });
    }

    if (
      documentIdParam &&
      String(existingShare.documentId) !== String(documentIdParam)
    ) {
      return res.status(404).json({ error: "Share record not found for document" });
    }

    // G4: Verify owner/admin identity before revoking
    await authorizeDocumentAccess(
      req.user,
      String(existingShare.documentId),
      "MANAGE",
    );

    const updated = await withTransaction(async (session) => {
      const revoked = await Share.findOneAndUpdate(
        { _id: existingShare._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
        { new: true, session },
      );

      if (!revoked) {
        throw createHttpError(409, "Share access has already been revoked");
      }

      await appendAuditEntry(
        {
          actorId: req.user._id,
          action: "REVOKE",
          documentId: existingShare.documentId,
        },
        session,
      );

      return revoked;
    });

    return res.status(200).json({
      message: "Access revoked immediately",
      share: {
        id: String(updated._id),
        documentId: String(updated.documentId),
        revokedAt: updated.revokedAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDocumentShares,
  shareDocument,
  revokeShare,
};
