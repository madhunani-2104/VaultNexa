const mongoose = require("mongoose");

const shareSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      immutable: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    sharedWith: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    permission: {
      type: String,
      enum: ["VIEW", "DOWNLOAD"],
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: false },
    versionKey: false,
  },
);

shareSchema.index(
  { documentId: 1, sharedWith: 1 },
  {
    unique: true,
    partialFilterExpression: { revokedAt: null },
  },
);
shareSchema.index({ sharedWith: 1, revokedAt: 1, createdAt: -1 });

module.exports = mongoose.model("Share", shareSchema);
