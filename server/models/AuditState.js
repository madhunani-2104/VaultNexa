const mongoose = require("mongoose");

const auditStateSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "global",
    },
    sequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    lastHash: {
      type: String,
      required: true,
      default: "0".repeat(64),
      minlength: 64,
      maxlength: 64,
      match: /^[a-f0-9]{64}$/,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

module.exports = mongoose.model("AuditState", auditStateSchema);
