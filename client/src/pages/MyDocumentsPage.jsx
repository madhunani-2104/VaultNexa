import { useCallback, useEffect, useMemo, useState } from "react";
import {
  UploadCloud,
  Search,
  Eye,
  Download,
  Share2,
  Trash2,
  FolderLock,
} from "lucide-react";
import {
  documentsApi,
  extractErrorMessage,
  fetchDocumentBlob,
} from "../lib/api";
import { formatBytes, formatDateTime, formatMimeLabel } from "../lib/format";
import { useToast } from "../context/useToast";
import UploadModal from "../components/UploadModal";
import ShareModal from "../components/ShareModal";
import DocumentViewerModal from "../components/DocumentViewerModal";
import ConfirmDialog from "../components/ConfirmDialog";
import { FileTypeIcon } from "../components/ActionBadge";

const TYPE_FILTERS = [
  { label: "All Types", value: "" },
  { label: "PDF", value: "application/pdf" },
  { label: "PNG", value: "image/png" },
  { label: "JPEG", value: "image/jpeg" },
  { label: "WebP", value: "image/webp" },
  { label: "TXT", value: "text/plain" },
];

export default function MyDocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [mimeFilter, setMimeFilter] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareDoc, setShareDoc] = useState(null);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await documentsApi.listMine();
      setDocuments(list);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load documents"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    documentsApi
      .listMine()
      .then((list) => {
        if (active) {
          setDocuments(list);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Failed to load documents"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const matchesQuery = !q || d.originalName.toLowerCase().includes(q);
      const matchesType = !mimeFilter || d.mimeType === mimeFilter;
      return matchesQuery && matchesType;
    });
  }, [documents, search, mimeFilter]);

  const handleDownload = async (doc) => {
    try {
      const { blob } = await fetchDocumentBlob(doc.id, "download");
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = doc.originalName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded "${doc.originalName}"`);
    } catch (err) {
      toast.error(err.message || "Download failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentsApi.remove(deleteTarget.id);
      toast.success(`"${deleteTarget.originalName}" deleted permanently`);
      setDeleteTarget(null);
      await loadDocuments();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete document"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage your private files and granular sharing permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
        >
          <UploadCloud className="h-4 w-4" />
          Upload File
        </button>
      </div>

      {/* Search & Type Filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 focus-within:border-[#4F46E5]">
          <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents by filename..."
            className="w-full bg-transparent text-sm text-[#0F172A] focus:outline-none"
          />
        </div>

        <select
          value={mimeFilter}
          onChange={(e) => setMimeFilter(e.target.value)}
          aria-label="Filter by file type"
          className="rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
        >
          {TYPE_FILTERS.map((f) => (
            <option key={f.value || "all"} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#EF4444]">
          {error}
        </div>
      )}

      {/* Documents Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-12 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
              <FolderLock className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#0F172A]">
              {search || mimeFilter
                ? "No documents match your filter"
                : "Your private vault is empty"}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {search || mimeFilter
                ? "Try clearing your search or selecting another file type."
                : "Upload a PDF, image, or text document to get started."}
            </p>
            {!search && !mimeFilter && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <UploadCloud className="h-4 w-4" />
                Upload your first document
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3.5">Document</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Size</th>
                  <th className="px-4 py-3.5">Active Shares</th>
                  <th className="px-4 py-3.5">Uploaded</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((doc) => (
                  <tr
                    key={doc.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-3.5 font-medium text-[#0F172A]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
                          <FileTypeIcon mimeType={doc.mimeType} />
                        </div>
                        <span className="max-w-xs truncate">
                          {doc.originalName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold text-[#0F172A]">
                        {formatMimeLabel(doc.mimeType)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {formatBytes(doc.size)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          doc.activeShareCount > 0
                            ? "bg-indigo-50 text-[#4F46E5]"
                            : "bg-slate-100 text-[#64748B]"
                        }`}
                      >
                        {doc.activeShareCount || 0} active
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {formatDateTime(doc.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewerDoc(doc)}
                          title="Preview document"
                          className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(doc)}
                          title="Download document"
                          className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5]"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShareDoc(doc)}
                          title="Share & manage permissions"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-[#4F46E5] transition-colors hover:bg-indigo-100"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Share
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          title="Delete permanently"
                          className="rounded-lg border border-rose-200 p-1.5 text-[#EF4444] transition-colors hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={loadDocuments}
      />

      <ShareModal
        document={shareDoc}
        onClose={() => setShareDoc(null)}
        onUpdated={loadDocuments}
      />

      <DocumentViewerModal
        document={viewerDoc}
        permission="OWNER"
        isOwner
        onClose={() => setViewerDoc(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete document permanently?"
        description={`"${deleteTarget?.originalName}" will be permanently removed from private storage and all active shares will be terminated.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
