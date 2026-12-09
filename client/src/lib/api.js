import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export function extractErrorMessage(err, fallback = "Something went wrong") {
  return (
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

export const authApi = {
  me: () => api.get("/auth/me").then((r) => r.data.user),
  login: (payload) => api.post("/auth/login", payload).then((r) => r.data.user),
  register: (payload) =>
    api.post("/auth/register", payload).then((r) => r.data.user),
  logout: () => api.post("/auth/logout").then((r) => r.data),
};

export const documentsApi = {
  dashboardStats: () =>
    api.get("/documents/dashboard/stats").then((r) => r.data),
  listMine: () => api.get("/documents").then((r) => r.data.documents),
  listShared: () => api.get("/documents/shared").then((r) => r.data.documents),
  getMetadata: (id) => api.get(`/documents/${id}`).then((r) => r.data.document),
  upload: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post("/documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data.document);
  },
  remove: (id) => api.delete(`/documents/${id}`).then((r) => r.data),
  listShares: (id) =>
    api.get(`/documents/${id}/shares`).then((r) => r.data.shares),
  share: (id, payload) =>
    api.post(`/documents/${id}/shares`, payload).then((r) => r.data.share),
  revokeShare: (documentId, shareId) =>
    api.delete(`/documents/${documentId}/shares/${shareId}`).then((r) => r.data),
};

export async function fetchDocumentBlob(id, mode = "view") {
  const response = await fetch(`/api/documents/${id}/${mode}`, {
    method: "GET",
    credentials: "include",
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.error) errorMessage = data.error;
    } catch {
      // Ignore non-JSON error payloads
    }
    const err = new Error(errorMessage);
    err.status = response.status;
    throw err;
  }

  const blob = await response.blob();
  return {
    blob,
    contentType: response.headers.get("content-type") || blob.type,
  };
}

export const auditApi = {
  list: (params = {}) => api.get("/audit", { params }).then((r) => r.data),
  verify: () => api.get("/audit/verify").then((r) => r.data),
};

export default api;
