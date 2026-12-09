const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    action: {
      type: String,
      enum: [
        "LOGIN",
        "LOGOUT",
        "UPLOAD",
        "SHARE",
        "REVOKE",
        "VIEW",
        "DOWNLOAD",
        "DELETE",
      ],
      required: true,
      immutable: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      default: null,
      immutable: true,
      index: true,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
    sequence: {
      type: Number,
      required: true,
      min: 1,
      immutable: true,
    },
    previousHash: {
      type: String,
      required: true,
      minlength: 64,
      maxlength: 64,
      match: /^[a-f0-9]{64}$/,
      immutable: true,
    },
    hash: {
      type: String,
      required: true,
      minlength: 64,
      maxlength: 64,
      match: /^[a-f0-9]{64}$/,
      immutable: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

auditLogSchema.index({ sequence: 1 }, { unique: true });
auditLogSchema.index({ documentId: 1, sequence: 1 });

auditLogSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne"],
  function () {
    throw new Error("Audit records are append-only");
  },
);

auditLogSchema.pre(
  ["deleteOne", "deleteMany", "findOneAndDelete", "findByIdAndDelete"],
  function () {
    throw new Error("Audit records are append-only");
  },
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
