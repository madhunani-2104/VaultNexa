const crypto = require("crypto");
const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const AuditState = require("../models/AuditState");

const GENESIS_HASH = "0".repeat(64);

function computeAuditHash({
  sequence,
  actorId,
  action,
  documentId,
  timestamp,
  previousHash,
}) {
  const payload = JSON.stringify({
    sequence,
    actorId: String(actorId),
    action,
    documentId: documentId ? String(documentId) : null,
    timestamp: new Date(timestamp).toISOString(),
    previousHash,
  });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

/**
 * Execute work inside a MongoDB ACID transaction when supported (Atlas / ReplSet),
 * ensuring concurrency-safe hash-chain sequencing and rollback on failure.
 */
async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Append a single tamper-evident audit entry within an active MongoDB session.
 * Uses the AuditState singleton document to serialize concurrent writes via
 * MongoDB document locking + WriteConflict retry inside withTransaction.
 */
async function appendAuditEntry(
  { actorId, action, documentId = null, timestamp = new Date() },
  session,
) {
  if (!session) {
    throw new Error("appendAuditEntry requires an active MongoDB session");
  }

  const ts = new Date(timestamp);
  let state = await AuditState.findById("global").session(session);
  if (!state) {
    const latest = await AuditLog.findOne({})
      .sort({ sequence: -1 })
      .session(session)
      .lean();
    state = {
      sequence: latest ? latest.sequence : 0,
      lastHash: latest ? latest.hash : GENESIS_HASH,
    };
  }

  const nextSequence = state.sequence + 1;
  const previousHash = state.lastHash;
  const hash = computeAuditHash({
    sequence: nextSequence,
    actorId,
    action,
    documentId,
    timestamp: ts,
    previousHash,
  });

  await AuditState.findOneAndUpdate(
    { _id: "global" },
    { $set: { sequence: nextSequence, lastHash: hash } },
    { upsert: true, session },
  );

  const [created] = await AuditLog.create(
    [
      {
        actorId,
        action,
        documentId,
        timestamp: ts,
        sequence: nextSequence,
        previousHash,
        hash,
      },
    ],
    { session },
  );

  return created;
}

/**
 * Convenience wrapper for standalone audited actions (e.g. LOGIN, LOGOUT, VIEW, DOWNLOAD).
 */
async function recordAuditEvent({ actorId, action, documentId = null }) {
  return withTransaction(async (session) => {
    return appendAuditEntry({ actorId, action, documentId }, session);
  });
}

/**
 * Verify the entire SHA-256 audit log chain from sequence 1 to latest.
 */
async function verifyAuditChain() {
  const entries = await AuditLog.find({}).sort({ sequence: 1 }).lean();

  if (entries.length === 0) {
    return {
      valid: true,
      totalEntries: 0,
      verifiedEntries: 0,
      brokenAtSequence: null,
      reason: null,
      latestHash: GENESIS_HASH,
    };
  }

  let expectedSequence = 1;
  let expectedPreviousHash = GENESIS_HASH;

  for (const entry of entries) {
    if (entry.sequence !== expectedSequence) {
      return {
        valid: false,
        totalEntries: entries.length,
        verifiedEntries: expectedSequence - 1,
        brokenAtSequence: expectedSequence,
        reason: `Sequence gap or mismatch: expected ${expectedSequence}, found ${entry.sequence}`,
        latestHash: expectedPreviousHash,
      };
    }

    if (entry.previousHash !== expectedPreviousHash) {
      return {
        valid: false,
        totalEntries: entries.length,
        verifiedEntries: expectedSequence - 1,
        brokenAtSequence: entry.sequence,
        reason: `Previous hash mismatch at sequence ${entry.sequence}`,
        latestHash: expectedPreviousHash,
      };
    }

    const expectedHash = computeAuditHash({
      sequence: entry.sequence,
      actorId: entry.actorId,
      action: entry.action,
      documentId: entry.documentId,
      timestamp: entry.timestamp,
      previousHash: entry.previousHash,
    });

    if (entry.hash !== expectedHash) {
      return {
        valid: false,
        totalEntries: entries.length,
        verifiedEntries: expectedSequence - 1,
        brokenAtSequence: entry.sequence,
        reason: `Hash tamper detected at sequence ${entry.sequence}`,
        latestHash: expectedPreviousHash,
      };
    }

    expectedPreviousHash = entry.hash;
    expectedSequence += 1;
  }

  return {
    valid: true,
    totalEntries: entries.length,
    verifiedEntries: entries.length,
    brokenAtSequence: null,
    reason: null,
    latestHash: expectedPreviousHash,
  };
}

module.exports = {
  GENESIS_HASH,
  computeAuditHash,
  withTransaction,
  appendAuditEntry,
  recordAuditEvent,
  verifyAuditChain,
};
