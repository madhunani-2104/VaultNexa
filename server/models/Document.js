const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 512,
    },
    mimeType: {
      type: String,
      required: true,
      maxlength: 255,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: 25 * 1024 * 1024,
    },
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: false },
    versionKey: false,
  },
);

documentSchema.index({ ownerId: 1, createdAt: -1 });

documentSchema.pre(
  ["updateOne", "findOneAndUpdate", "replaceOne"],
  function () {
    throw new Error(
      "Document updates must use explicit application operations",
    );
  },
);

documentSchema.pre(
  ["deleteOne", "findOneAndDelete", "findByIdAndDelete"],
  function () {
    throw new Error(
      "Document deletes must use explicit application operations",
    );
  },
);

module.exports = mongoose.model("Document", documentSchema);
