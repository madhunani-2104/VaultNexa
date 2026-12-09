/**
 * Live Security Gate Verification Script for TrustVault
 * Usage: node server/scripts/verifyLive.js https://your-app.onrender.com
 */

const assert = require("assert");

const BASE_URL = (process.argv[2] || process.env.LIVE_URL || "").replace(/\/$/, "");
if (!BASE_URL) {
  console.error("Usage: node server/scripts/verifyLive.js <BASE_URL>");
  process.exit(1);
}

const SAMPLE_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF",
);

class CookieJarClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  updateCookies(headers) {
    const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(";");
      const eq = pair.indexOf("=");
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (!val) {
          this.cookies.delete(name);
        } else {
          this.cookies.set(name, val);
        }
      }
    }
  }

  cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });
    this.updateCookies(res.headers);
    return res;
  }

  async json(path, method = "GET", body) {
    const res = await this.request(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data, headers: res.headers };
  }
}

async function run() {
  console.log(`Running live security gate verification against ${BASE_URL}`);
  const runId = Date.now();

  // 1. Health & Public Home Page
  const home = await fetch(`${BASE_URL}/`);
  assert.strictEqual(home.status, 200, "Public SPA should return 200");

  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.strictEqual(healthRes.status, 200, "Health check must return 200");
  const health = await healthRes.json();
  assert.strictEqual(health.status, "ok", "Database health must be ok");
  console.log("PASS: Public entry & /api/health ok");

  const owner = new CookieJarClient(BASE_URL);
  const viewer = new CookieJarClient(BASE_URL);
  const stranger = new CookieJarClient(BASE_URL);

  const ownerEmail = `tv-owner-${runId}@example.com`;
  const viewerEmail = `tv-viewer-${runId}@example.com`;
  const strangerEmail = `tv-stranger-${runId}@example.com`;

  // 2. Register users
  const regOwner = await owner.json("/api/auth/register", "POST", {
    name: "Live Owner",
    email: ownerEmail,
    password: "Password123",
  });
  assert.strictEqual(regOwner.status, 201);

  const regViewer = await viewer.json("/api/auth/register", "POST", {
    name: "Live Viewer",
    email: viewerEmail,
    password: "Password123",
  });
  assert.strictEqual(regViewer.status, 201);

  const regStranger = await stranger.json("/api/auth/register", "POST", {
    name: "Live Stranger",
    email: strangerEmail,
    password: "Password123",
  });
  assert.strictEqual(regStranger.status, 201);
  console.log("PASS: User registration & session cookies");

  // 3. Upload PDF
  const form = new FormData();
  form.append(
    "file",
    new Blob([SAMPLE_PDF], { type: "application/pdf" }),
    "live-verify.pdf",
  );
  const uploadRes = await owner.request("/api/documents", {
    method: "POST",
    body: form,
  });
  assert.strictEqual(uploadRes.status, 201, "Upload must succeed");
  const uploadJson = await uploadRes.json();
  const docId = uploadJson.document.id;
  assert.ok(docId, "Uploaded document ID missing");
  console.log("PASS: Private document upload");

  // 4. G1: Unauthorized stranger access blocked
  const unauthRes = await fetch(`${BASE_URL}/api/documents/${docId}/view`);
  assert.strictEqual(unauthRes.status, 401, "Unauthenticated access must be 401");

  const strangerView = await stranger.request(`/api/documents/${docId}/view`);
  assert.strictEqual(strangerView.status, 403, "Stranger view must be 403");
  console.log("PASS: G1 Unauthorized access prevention");

  // 5. G3: Share VIEW & verify download denied
  const shareView = await owner.json(`/api/documents/${docId}/shares`, "POST", {
    recipientEmail: viewerEmail,
    permission: "VIEW",
  });
  assert.strictEqual(shareView.status, 201);
  const shareId = shareView.data.share.id;

  const viewerView = await viewer.request(`/api/documents/${docId}/view`);
  assert.strictEqual(viewerView.status, 200, "VIEW user must be able to view");
  const viewerDownload = await viewer.request(`/api/documents/${docId}/download`);
  assert.strictEqual(viewerDownload.status, 403, "VIEW user must NOT download");
  console.log("PASS: G3 Permission enforcement (VIEW vs DOWNLOAD)");

  // 6. G4: Recipient cannot share/revoke/delete
  const recipShare = await viewer.json(`/api/documents/${docId}/shares`, "POST", {
    recipientEmail: strangerEmail,
    permission: "VIEW",
  });
  assert.strictEqual(recipShare.status, 403);
  const recipDelete = await viewer.json(`/api/documents/${docId}`, "DELETE");
  assert.strictEqual(recipDelete.status, 403);
  console.log("PASS: G4 Owner-only controls");

  // 7. G2: Immediate revocation
  const revokeRes = await owner.json(
    `/api/documents/${docId}/shares/${shareId}`,
    "DELETE",
  );
  assert.strictEqual(revokeRes.status, 200);
  const afterRevokeView = await viewer.request(`/api/documents/${docId}/view`);
  assert.strictEqual(
    afterRevokeView.status,
    403,
    "Old document URL must return 403 immediately after revocation",
  );
  console.log("PASS: G2 Immediate revocation");

  // 8. G5: Audit verification & cleanup delete
  const delRes = await owner.json(`/api/documents/${docId}`, "DELETE");
  assert.strictEqual(delRes.status, 200);

  const verifyRes = await owner.json("/api/audit/verify");
  assert.strictEqual(verifyRes.status, 200);
  assert.strictEqual(verifyRes.data.valid, true, "Audit hash chain must be valid");
  console.log(
    `PASS: G5 Audit hash chain valid (${verifyRes.data.verifiedEntries} entries)`,
  );

  // 9. Logout & session invalidation
  const oldCookie = owner.cookieHeader();
  const logoutRes = await owner.json("/api/auth/logout", "POST");
  assert.strictEqual(logoutRes.status, 200);
  const replayMe = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Cookie: oldCookie },
  });
  assert.strictEqual(replayMe.status, 401, "Replayed cookie after logout must 401");
  console.log("PASS: Logout & session invalidation");
  console.log("ALL LIVE SECURITY CHECKS PASSED!");
}

run().catch((err) => {
  console.error("LIVE VERIFICATION FAILED:", err);
  process.exit(1);
});
