const mongoose = require("mongoose");
const {
  validateUploadedFile,
  generateStorageKey,
  MAX_FILE_SIZE_BYTES,
} = require("../utils/fileValidation");
const { computeAuditHash, GENESIS_HASH } = require("../services/auditService");
const AuditLog = require("../models/AuditLog");
const Document = require("../models/Document");

describe("Unit security controls (file validation, hashing, immutability guards)", () => {
  test("Accepts valid PDF with matching %PDF- signature", () => {
    const pdfBuf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF");
    const result = validateUploadedFile({
      originalname: "Confidential Report.pdf",
      mimetype: "application/pdf",
      size: pdfBuf.length,
      buffer: pdfBuf,
    });
    expect(result.valid).toBe(true);
    expect(result.canonicalExt).toBe(".pdf");
  });

  test("Rejects spoofed PDF where magic bytes are PNG or executable", () => {
    const fakePdf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const res1 = validateUploadedFile({
      originalname: "spoof.pdf",
      mimetype: "application/pdf",
      size: fakePdf.length,
      buffer: fakePdf,
    });
    expect(res1.valid).toBe(false);

    const exeAsTxt = Buffer.from("MZ\x90\x00\x03\x00");
    const res2 = validateUploadedFile({
      originalname: "payload.txt",
      mimetype: "text/plain",
      size: exeAsTxt.length,
      buffer: exeAsTxt,
    });
    expect(res2.valid).toBe(false);
  });

  test("Rejects SVG/HTML XSS payloads and oversized files", () => {
    const svg = Buffer.from('<svg onload="alert(1)"></svg>');
    const resSvg = validateUploadedFile({
      originalname: "xss.svg",
      mimetype: "image/svg+xml",
      size: svg.length,
      buffer: svg,
    });
    expect(resSvg.valid).toBe(false);

    const htmlAsTxt = Buffer.from("<html><script>alert(1)</script></html>");
    const resHtmlTxt = validateUploadedFile({
      originalname: "note.txt",
      mimetype: "text/plain",
      size: htmlAsTxt.length,
      buffer: htmlAsTxt,
    });
    expect(resHtmlTxt.valid).toBe(false);

    const oversized = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x41);
    const resSize = validateUploadedFile({
      originalname: "big.txt",
      mimetype: "text/plain",
      size: oversized.length,
      buffer: oversized,
    });
    expect(resSize.valid).toBe(false);
  });

  test("Generates unique unguessable storage keys", () => {
    const k1 = generateStorageKey("user1", ".pdf");
    const k2 = generateStorageKey("user1", ".pdf");
    expect(k1).not.toBe(k2);
    expect(k1).toMatch(/^vault\/user1\/[0-9a-f-]{36}\.pdf$/);
  });

  test("Audit SHA-256 hash is deterministic and sensitive to field tampering", () => {
    const actorId = new mongoose.Types.ObjectId();
    const documentId = new mongoose.Types.ObjectId();
    const ts = new Date("2026-12-09T10:00:00.000Z");

    const h1 = computeAuditHash({
      sequence: 1,
      actorId,
      action: "UPLOAD",
      documentId,
      timestamp: ts,
      previousHash: GENESIS_HASH,
    });
    const h2 = computeAuditHash({
      sequence: 1,
      actorId,
      action: "UPLOAD",
      documentId,
      timestamp: ts,
      previousHash: GENESIS_HASH,
    });
    const tampered = computeAuditHash({
      sequence: 1,
      actorId,
      action: "DELETE",
      documentId,
      timestamp: ts,
      previousHash: GENESIS_HASH,
    });

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(tampered).not.toBe(h1);
  });

  test("Mongoose guards block AuditLog updates/deletes and Document query deletes", async () => {
    await expect(
      AuditLog.updateOne({}, { $set: { action: "DELETE" } }),
    ).rejects.toThrow("Audit records are append-only");

    await expect(AuditLog.deleteMany({})).rejects.toThrow(
      "Audit records are append-only",
    );

    await expect(Document.deleteOne({})).rejects.toThrow(
      "Document deletes must use explicit application operations",
    );
  });
});
