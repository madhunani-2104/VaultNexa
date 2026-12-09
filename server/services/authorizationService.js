const mongoose = require("mongoose");
const Document = require("../models/Document");
const Share = require("../models/Share");

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function assertValidObjectId(id, label = "ID") {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
    throw createHttpError(400, `Invalid ${label}`);
  }
}

/**
 * Enforce G1, G2, G3, and G4 against fresh MongoDB state on every request.
 * @param {object} user - Authenticated user from req.user
 * @param {string} documentId - Target document ObjectId string
 * @param {"VIEW"|"DOWNLOAD"|"MANAGE"} requiredAction
 */
async function authorizeDocumentAccess(user, documentId, requiredAction) {
  assertValidObjectId(documentId, "document ID");

  const doc = await Document.findById(documentId).lean();
  if (!doc) {
    throw createHttpError(404, "Document not found");
  }

  const isOwner = String(doc.ownerId) === String(user._id);
  if (isOwner) {
    return {
      document: doc,
      isOwner: true,
      permission: "OWNER",
      share: null,
    };
  }

  if (requiredAction === "MANAGE") {
    if (user.role === "admin") {
      return {
        document: doc,
        isOwner: false,
        permission: "ADMIN",
        share: null,
      };
    }
    throw createHttpError(
      403,
      "Only the document owner can manage sharing or delete this document",
    );
  }

  // G2: Always query active Share from MongoDB on every request (never cached)
  const share = await Share.findOne({
    documentId: doc._id,
    sharedWith: user._id,
    revokedAt: null,
  }).lean();

  if (!share) {
    throw createHttpError(403, "You are not authorized to access this document");
  }

  // G3: Enforce VIEW vs DOWNLOAD server-side
  if (requiredAction === "DOWNLOAD" && share.permission !== "DOWNLOAD") {
    throw createHttpError(
      403,
      "Download denied: your access is restricted to VIEW only",
    );
  }

  return {
    document: doc,
    isOwner: false,
    permission: share.permission,
    share,
  };
}

module.exports = {
  createHttpError,
  assertValidObjectId,
  authorizeDocumentAccess,
};
