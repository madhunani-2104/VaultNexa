require("dotenv").config();

const request = require("supertest");
const mongoose = require("mongoose");
const { connectDatabase, disconnectDatabase } = require("../config/database");
const { createApp } = require("../app");
const User = require("../models/User");
const Document = require("../models/Document");
const Share = require("../models/Share");
const AuditLog = require("../models/AuditLog");
const AuditState = require("../models/AuditState");
const { verifyAuditChain } = require("../services/auditService");
const { clearTestMemoryBucket } = require("../services/storageService");

const SAMPLE_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF",
);

describe("TrustVault Mandatory Security Gates (G1-G5)", () => {
  let app;

  beforeAll(async () => {
    const uri = process.env.TEST_MONGODB_URI;
    if (!uri) {
      throw new Error(
        "TEST_MONGODB_URI is required to run integration security gate tests",
      );
    }
    const conn = await connectDatabase(uri);
    await Promise.all([
      User.init(),
      Document.init(),
      Share.init(),
      AuditLog.init(),
      AuditState.init(),
    ]);
    app = createApp({ mongoClient: conn.getClient() });
  });

  beforeEach(async () => {
    clearTestMemoryBucket();
    await Promise.all([
      User.collection.deleteMany({}),
      Document.collection.deleteMany({}),
      Share.collection.deleteMany({}),
      AuditLog.collection.deleteMany({}),
      AuditState.collection.deleteMany({}),
      mongoose.connection.collection("sessions").deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  async function registerAndAgent(name, email, password = "Password123") {
    const agent = request.agent(app);
    const res = await agent
      .post("/api/auth/register")
      .send({ name, email, password });
    expect(res.status).toBe(201);
    return { agent, user: res.body.user };
  }

  async function uploadSamplePdf(agent, filename = "secret-brief.pdf") {
    const res = await agent
      .post("/api/documents")
      .attach("file", SAMPLE_PDF, {
        filename,
        contentType: "application/pdf",
      });
    expect(res.status).toBe(201);
    return res.body.document;
  }

  test("G1: Unauthorized document viewing and downloading are blocked (401 & 403)", async () => {
    const { agent: ownerAgent } = await registerAndAgent(
      "Owner Alice",
      "alice@trustvault.test",
    );
    const { agent: strangerAgent } = await registerAndAgent(
      "Stranger Eve",
      "eve@trustvault.test",
    );

    const doc = await uploadSamplePdf(ownerAgent);

    // Unauthenticated requests
    const unauthView = await request(app).get(`/api/documents/${doc.id}/view`);
    const unauthDl = await request(app).get(`/api/documents/${doc.id}/download`);
    expect(unauthView.status).toBe(401);
    expect(unauthDl.status).toBe(401);

    // Authenticated non-owner / non-recipient (IDOR prevention)
    const strangerMeta = await strangerAgent.get(`/api/documents/${doc.id}`);
    const strangerView = await strangerAgent.get(
      `/api/documents/${doc.id}/view`,
    );
    const strangerDl = await strangerAgent.get(
      `/api/documents/${doc.id}/download`,
    );
    expect(strangerMeta.status).toBe(403);
    expect(strangerView.status).toBe(403);
    expect(strangerDl.status).toBe(403);

    // Invalid ObjectId & nonexistent ObjectId
    const badId = await strangerAgent.get("/api/documents/not-an-id/view");
    expect(badId.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFound = await strangerAgent.get(
      `/api/documents/${missingId}/view`,
    );
    expect(notFound.status).toBe(404);
  });

  test("G3: VIEW permission allows viewing but denies downloading; DOWNLOAD permission allows both", async () => {
    const { agent: ownerAgent } = await registerAndAgent(
      "Owner Alice",
      "alice@trustvault.test",
    );
    const { agent: viewerAgent } = await registerAndAgent(
      "Viewer Bob",
      "bob@trustvault.test",
    );
    const { agent: downloaderAgent } = await registerAndAgent(
      "Downloader Carol",
      "carol@trustvault.test",
    );

    const doc = await uploadSamplePdf(ownerAgent);

    // Share with Bob (VIEW) and Carol (DOWNLOAD)
    const shareBob = await ownerAgent
      .post(`/api/documents/${doc.id}/shares`)
      .send({ recipientEmail: "bob@trustvault.test", permission: "VIEW" });
    expect(shareBob.status).toBe(201);

    const shareCarol = await ownerAgent
      .post(`/api/documents/${doc.id}/shares`)
      .send({ recipientEmail: "carol@trustvault.test", permission: "DOWNLOAD" });
    expect(shareCarol.status).toBe(201);

    // Bob can view
    const bobView = await viewerAgent.get(`/api/documents/${doc.id}/view`);
    expect(bobView.status).toBe(200);
    expect(bobView.headers["content-disposition"]).toMatch(/^inline;/);
    expect(Buffer.compare(bobView.body, SAMPLE_PDF)).toBe(0);

    // Bob CANNOT download
    const bobDownload = await viewerAgent.get(
      `/api/documents/${doc.id}/download`,
    );
    expect(bobDownload.status).toBe(403);

    // Carol can view AND download
    const carolView = await downloaderAgent.get(`/api/documents/${doc.id}/view`);
    expect(carolView.status).toBe(200);

    const carolDownload = await downloaderAgent.get(
      `/api/documents/${doc.id}/download`,
    );
    expect(carolDownload.status).toBe(200);
    expect(carolDownload.headers["content-disposition"]).toMatch(/^attachment;/);
    expect(Buffer.compare(carolDownload.body, SAMPLE_PDF)).toBe(0);

    // Exactly 1 DOWNLOAD audit event recorded (Bob's denied download wrote 0)
    const downloadAudits = await AuditLog.countDocuments({
      action: "DOWNLOAD",
    });
    expect(downloadAudits).toBe(1);
  });

  test("G2: Revocation takes effect immediately on previously used document references", async () => {
    const { agent: ownerAgent } = await registerAndAgent(
      "Owner Alice",
      "alice@trustvault.test",
    );
    const { agent: recipientAgent } = await registerAndAgent(
      "Recipient Bob",
      "bob@trustvault.test",
    );

    const doc = await uploadSamplePdf(ownerAgent);
    const shareRes = await ownerAgent
      .post(`/api/documents/${doc.id}/shares`)
      .send({ recipientEmail: "bob@trustvault.test", permission: "DOWNLOAD" });
    expect(shareRes.status).toBe(201);
    const shareId = shareRes.body.share.id;

    // Recipient accesses document before revocation
    const beforeView = await recipientAgent.get(`/api/documents/${doc.id}/view`);
    const beforeDl = await recipientAgent.get(
      `/api/documents/${doc.id}/download`,
    );
    expect(beforeView.status).toBe(200);
    expect(beforeDl.status).toBe(200);

    // Owner revokes immediately
    const revokeRes = await ownerAgent.delete(
      `/api/documents/${doc.id}/shares/${shareId}`,
    );
    expect(revokeRes.status).toBe(200);

    // Same exact document URLs immediately fail with 403
    const afterView = await recipientAgent.get(`/api/documents/${doc.id}/view`);
    const afterDl = await recipientAgent.get(
      `/api/documents/${doc.id}/download`,
    );
    const afterMeta = await recipientAgent.get(`/api/documents/${doc.id}`);
    expect(afterView.status).toBe(403);
    expect(afterDl.status).toBe(403);
    expect(afterMeta.status).toBe(403);
  });

  test("G4: Owner-only share, revoke, and delete controls", async () => {
    const { agent: ownerAgent } = await registerAndAgent(
      "Owner Alice",
      "alice@trustvault.test",
    );
    const { agent: recipientAgent } = await registerAndAgent(
      "Recipient Bob",
      "bob@trustvault.test",
    );
    await registerAndAgent("Third Party Eve", "eve@trustvault.test");

    const doc = await uploadSamplePdf(ownerAgent);
    const shareRes = await ownerAgent
      .post(`/api/documents/${doc.id}/shares`)
      .send({ recipientEmail: "bob@trustvault.test", permission: "DOWNLOAD" });
    const shareId = shareRes.body.share.id;

    // Recipient cannot view share list, re-share, revoke, or delete
    const listSharesAttempt = await recipientAgent.get(
      `/api/documents/${doc.id}/shares`,
    );
    expect(listSharesAttempt.status).toBe(403);

    const shareAttempt = await recipientAgent
      .post(`/api/documents/${doc.id}/shares`)
      .send({ recipientEmail: "eve@trustvault.test", permission: "VIEW" });
    expect(shareAttempt.status).toBe(403);

    const revokeAttempt = await recipientAgent.delete(
      `/api/documents/${doc.id}/shares/${shareId}`,
    );
    expect(revokeAttempt.status).toBe(403);

    const deleteAttempt = await recipientAgent.delete(
      `/api/documents/${doc.id}`,
    );
    expect(deleteAttempt.status).toBe(403);

    // Owner CAN delete
    const ownerDelete = await ownerAgent.delete(`/api/documents/${doc.id}`);
    expect(ownerDelete.status).toBe(200);

    const afterDelete = await ownerAgent.get(`/api/documents/${doc.id}/view`);
    expect(afterDelete.status).toBe(404);
  });

  test("Session invalidation on logout rejects reused session cookies", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Alice",
      email: "alice@trustvault.test",
      password: "Password123",
    });

    const loginRes = await agent.post("/api/auth/login").send({
      email: "alice@trustvault.test",
      password: "Password123",
    });
    expect(loginRes.status).toBe(200);
    const cookieHeader = loginRes.headers["set-cookie"]?.[0];
    expect(cookieHeader).toBeTruthy();

    // Cookie works before logout
    const meBefore = await request(app)
      .get("/api/auth/me")
      .set("Cookie", cookieHeader);
    expect(meBefore.status).toBe(200);

    // Logout destroys server-side MongoDB session
    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    // Replaying old cookie fails with 401
    const meAfter = await request(app)
      .get("/api/auth/me")
      .set("Cookie", cookieHeader);
    const docsAfter = await request(app)
      .get("/api/documents")
      .set("Cookie", cookieHeader);
    expect(meAfter.status).toBe(401);
    expect(docsAfter.status).toBe(401);
  });

  test("G5: Audit trail logs all 8 actions once per success, maintains SHA-256 chain, and detects tampering", async () => {
    const { agent: ownerAgent } = await registerAndAgent(
      "Owner Alice",
      "alice@trustvault.test",
    );
    const { agent: bobAgent } = await registerAndAgent(
      "Bob",
      "bob@trustvault.test",
    );

    // 1. LOGIN
    await ownerAgent
      .post("/api/auth/login")
      .send({ email: "alice@trustvault.test", password: "Password123" });
    // Failed login must produce 0 audit entries
    await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@trustvault.test", password: "WrongPassword9" });

    // 2. UPLOAD
    const doc = await uploadSamplePdf(ownerAgent);
    // 3. SHARE
    const shareRes = await ownerAgent
      .post(`/api/documents/${doc.id}/shares`)
      .send({ recipientEmail: "bob@trustvault.test", permission: "DOWNLOAD" });
    const shareId = shareRes.body.share.id;
    // 4. VIEW
    await bobAgent.get(`/api/documents/${doc.id}/view`);
    // 5. DOWNLOAD
    await bobAgent.get(`/api/documents/${doc.id}/download`);
    // 6. REVOKE
    await ownerAgent.delete(`/api/documents/${doc.id}/shares/${shareId}`);
    // 7. DELETE
    await ownerAgent.delete(`/api/documents/${doc.id}`);
    // 8. LOGOUT
    await ownerAgent.post("/api/auth/logout");

    const logs = await AuditLog.find({}).sort({ sequence: 1 }).lean();
    expect(logs.map((l) => l.action)).toEqual([
      "LOGIN",
      "UPLOAD",
      "SHARE",
      "VIEW",
      "DOWNLOAD",
      "REVOKE",
      "DELETE",
      "LOGOUT",
    ]);

    const verifyOk = await verifyAuditChain();
    expect(verifyOk.valid).toBe(true);
    expect(verifyOk.totalEntries).toBe(8);
    expect(verifyOk.verifiedEntries).toBe(8);

    // No audit mutation endpoints exist
    const patchAudit = await bobAgent.patch("/api/audit").send({});
    const delAudit = await bobAgent.delete(`/api/audit/${logs[0]._id}`);
    expect(patchAudit.status).toBe(404);
    expect(delAudit.status).toBe(404);

    // Simulate privileged DB tampering directly on collection
    await AuditLog.collection.updateOne(
      { sequence: 3 },
      { $set: { action: "DELETE" } },
    );

    const verifyTampered = await bobAgent.get("/api/audit/verify");
    expect(verifyTampered.status).toBe(200);
    expect(verifyTampered.body.valid).toBe(false);
    expect(verifyTampered.body.brokenAtSequence).toBe(3);
  });

  test("G5 concurrency: Concurrent share and revoke requests preserve unique sequences and valid hash chain", async () => {
    const { agent: ownerAgent } = await registerAndAgent(
      "Owner Alice",
      "alice@trustvault.test",
    );
    await registerAndAgent("Bob", "bob@trustvault.test");
    await registerAndAgent("Carol", "carol@trustvault.test");
    await registerAndAgent("Dave", "dave@trustvault.test");

    const doc = await uploadSamplePdf(ownerAgent);

    // Concurrent shares to different users + duplicate race to Bob
    const shareResults = await Promise.all([
      ownerAgent
        .post(`/api/documents/${doc.id}/shares`)
        .send({ recipientEmail: "bob@trustvault.test", permission: "VIEW" }),
      ownerAgent
        .post(`/api/documents/${doc.id}/shares`)
        .send({ recipientEmail: "bob@trustvault.test", permission: "VIEW" }),
      ownerAgent
        .post(`/api/documents/${doc.id}/shares`)
        .send({ recipientEmail: "carol@trustvault.test", permission: "DOWNLOAD" }),
      ownerAgent
        .post(`/api/documents/${doc.id}/shares`)
        .send({ recipientEmail: "dave@trustvault.test", permission: "VIEW" }),
    ]);

    const createdShares = shareResults.filter((r) => r.status === 201);
    const conflictShares = shareResults.filter((r) => r.status === 409);
    expect(createdShares).toHaveLength(3);
    expect(conflictShares).toHaveLength(1);

    // Concurrent revokes on Bob's share + Carol/Dave
    const bobShareId = createdShares.find(
      (r) => r.body.share.recipient.email === "bob@trustvault.test",
    ).body.share.id;
    const carolShareId = createdShares.find(
      (r) => r.body.share.recipient.email === "carol@trustvault.test",
    ).body.share.id;

    const revokeResults = await Promise.all([
      ownerAgent.delete(`/api/documents/${doc.id}/shares/${bobShareId}`),
      ownerAgent.delete(`/api/documents/${doc.id}/shares/${bobShareId}`),
      ownerAgent.delete(`/api/documents/${doc.id}/shares/${carolShareId}`),
    ]);

    expect(revokeResults.filter((r) => r.status === 200)).toHaveLength(2);
    expect(revokeResults.filter((r) => r.status === 409)).toHaveLength(1);

    // Verify exact audit counts (1 UPLOAD + 3 SHARE + 2 REVOKE = 6) & unbroken SHA-256 chain
    const logs = await AuditLog.find({}).sort({ sequence: 1 }).lean();
    expect(logs).toHaveLength(6);
    expect(logs.map((l) => l.sequence)).toEqual([1, 2, 3, 4, 5, 6]);

    const chainCheck = await verifyAuditChain();
    expect(chainCheck.valid).toBe(true);
    expect(chainCheck.verifiedEntries).toBe(6);
  });
});
