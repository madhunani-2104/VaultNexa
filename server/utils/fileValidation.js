const crypto = require("crypto");
const path = require("path");

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = {
  "application/pdf": {
    extensions: [".pdf"],
    canonicalExt: ".pdf",
    verifySignature: (buf) =>
      buf.length >= 5 &&
      buf[0] === 0x25 &&
      buf[1] === 0x50 &&
      buf[2] === 0x44 &&
      buf[3] === 0x46 &&
      buf[4] === 0x2d, // %PDF-
  },
  "image/png": {
    extensions: [".png"],
    canonicalExt: ".png",
    verifySignature: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a,
  },
  "image/jpeg": {
    extensions: [".jpg", ".jpeg"],
    canonicalExt: ".jpg",
    verifySignature: (buf) =>
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  "image/webp": {
    extensions: [".webp"],
    canonicalExt: ".webp",
    verifySignature: (buf) =>
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP",
  },
  "text/plain": {
    extensions: [".txt"],
    canonicalExt: ".txt",
    verifySignature: (buf) => {
      if (!buf.length) return false;
      // Reject null bytes (binary disguised as text)
      if (buf.includes(0x00)) return false;
      // Reject common binary/executable headers
      if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return false; // MZ
      if (
        buf.length >= 4 &&
        buf[0] === 0x7f &&
        buf[1] === 0x45 &&
        buf[2] === 0x4c &&
        buf[3] === 0x46
      ) {
        return false; // ELF
      }
      if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) return false; // #!
      // Verify valid UTF-8 encoding
      const decoded = buf.toString("utf8");
      if (Buffer.from(decoded, "utf8").compare(buf) !== 0) {
        return false;
      }
      // Reject HTML/SVG script payloads masquerading as plain text
      const sample = decoded.slice(0, 1024).trimStart().toLowerCase();
      if (
        sample.startsWith("<!doctype html") ||
        sample.startsWith("<html") ||
        sample.startsWith("<svg") ||
        sample.includes("<script")
      ) {
        return false;
      }
      return true;
    },
  },
};

function sanitizeOriginalName(filename) {
  const base = path.basename(String(filename || "document"));
  const cleaned = base.replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, "_").trim();
  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "document";
  }
  return cleaned.slice(0, 200);
}

function validateUploadedFile(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    return { valid: false, error: "File payload is required" };
  }

  if (file.size <= 0 || file.buffer.length <= 0) {
    return { valid: false, error: "Empty files are not permitted" };
  }

  if (file.size > MAX_FILE_SIZE_BYTES || file.buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB`,
    };
  }

  const mimeType = String(file.mimetype || "").toLowerCase().trim();
  const rule = ALLOWED_TYPES[mimeType];
  if (!rule) {
    return {
      valid: false,
      error: "Unsupported file type. Allowed: PDF, PNG, JPEG, WebP, TXT",
    };
  }

  const originalName = sanitizeOriginalName(file.originalname);
  const ext = path.extname(originalName).toLowerCase();
  if (!rule.extensions.includes(ext)) {
    return {
      valid: false,
      error: `File extension "${ext || "none"}" does not match declared MIME type "${mimeType}"`,
    };
  }

  if (!rule.verifySignature(file.buffer)) {
    return {
      valid: false,
      error: "File signature does not match declared content type",
    };
  }

  return {
    valid: true,
    mimeType,
    originalName,
    canonicalExt: rule.canonicalExt,
    size: file.buffer.length,
  };
}

function generateStorageKey(ownerId, canonicalExt) {
  return `vault/${String(ownerId)}/${crypto.randomUUID()}${canonicalExt}`;
}

module.exports = {
  MAX_FILE_SIZE_BYTES,
  ALLOWED_TYPES,
  sanitizeOriginalName,
  validateUploadedFile,
  generateStorageKey,
};
