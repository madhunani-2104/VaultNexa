const mongoose = require("mongoose");
const User = require("../models/User");
const Document = require("../models/Document");
const Share = require("../models/Share");
const AuditLog = require("../models/AuditLog");

const objectId = () => new mongoose.Types.ObjectId();

describe("Phase 2 Mongoose models", () => {
  test("User normalizes and validates email", async () => {
    const user = new User({
      name: "Test User",
      email: " Test@Example.COM ",
      passwordHash: "hash-not-used-in-this-test",
    });

    await expect(user.validate()).resolves.toBeUndefined();
    expect(user.email).toBe("test@example.com");
  });

  test("Document requires ownership and positive size", async () => {
    const document = new Document({
      ownerId: objectId(),
      originalName: "report.pdf",
      storageKey: "private/report.pdf",
      mimeType: "application/pdf",
      size: 1024,
    });

    await expect(document.validate()).resolves.toBeUndefined();
  });

  test("Share accepts only supported permission values", async () => {
    const share = new Share({
      documentId: objectId(),
      ownerId: objectId(),
      sharedWith: objectId(),
      permission: "VIEW",
    });

    await expect(share.validate()).resolves.toBeUndefined();

    share.permission = "ADMIN";
    await expect(share.validate()).rejects.toMatchObject({
      errors: { permission: expect.any(Object) },
    });
  });

  test("AuditLog is immutable and defines sequence uniqueness", async () => {
    const audit = new AuditLog({
      actorId: objectId(),
      action: "VIEW",
      documentId: objectId(),
      timestamp: new Date(),
      sequence: 1,
      previousHash: "0".repeat(64),
      hash: "a".repeat(64),
    });

    await expect(audit.validate()).resolves.toBeUndefined();
    expect(audit.schema.path("actorId").options.immutable).toBe(true);
    expect(
      audit.schema.indexes().some(([fields]) => fields.sequence === 1),
    ).toBe(true);
  });
});
