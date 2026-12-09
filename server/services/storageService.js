const { createClient } = require("@supabase/supabase-js");

// Ephemeral store used strictly when NODE_ENV === "test" and Supabase env vars are absent.
const testMemoryBucket = new Map();

function isTestMemoryFallbackAllowed() {
  return (
    process.env.NODE_ENV === "test" &&
    (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for private storage",
    );
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function getBucketName() {
  return process.env.SUPABASE_BUCKET || "trustvault-private";
}

function assertStorageConfigured() {
  if (isTestMemoryFallbackAllowed()) {
    return;
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Private storage configuration missing: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set",
    );
  }
}

async function uploadObject({ storageKey, buffer, mimeType }) {
  if (isTestMemoryFallbackAllowed()) {
    testMemoryBucket.set(storageKey, {
      buffer: Buffer.from(buffer),
      mimeType,
    });
    return { storageKey };
  }

  const supabase = getSupabaseClient();
  const bucket = getBucketName();
  const { error } = await supabase.storage
    .from(bucket)
    .upload(storageKey, buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  return { storageKey };
}

async function downloadObject(storageKey) {
  if (isTestMemoryFallbackAllowed()) {
    const item = testMemoryBucket.get(storageKey);
    if (!item) {
      const err = new Error("Stored file not found");
      err.status = 404;
      throw err;
    }
    return Buffer.from(item.buffer);
  }

  const supabase = getSupabaseClient();
  const bucket = getBucketName();
  const { data, error } = await supabase.storage
    .from(bucket)
    .download(storageKey);

  if (error || !data) {
    const err = new Error(
      error ? `Storage download failed: ${error.message}` : "Stored file not found",
    );
    err.status = error?.statusCode === "404" ? 404 : 502;
    throw err;
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function deleteObject(storageKey) {
  if (isTestMemoryFallbackAllowed()) {
    testMemoryBucket.delete(storageKey);
    return;
  }

  const supabase = getSupabaseClient();
  const bucket = getBucketName();
  const { error } = await supabase.storage.from(bucket).remove([storageKey]);
  if (error) {
    throw new Error(`Storage delete failed: ${error.message}`);
  }
}

function clearTestMemoryBucket() {
  testMemoryBucket.clear();
}

module.exports = {
  assertStorageConfigured,
  uploadObject,
  downloadObject,
  deleteObject,
  clearTestMemoryBucket,
};
