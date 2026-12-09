import { useCallback, useEffect, useMemo, useState } from "react";
import {
  UploadCloud,
  Search,
  Eye,
  Download,
  Share2,
  Trash2,
  FileText,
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

export default function MyDocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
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
    if (!q) return documents;
    return documents.filter((d) =>
      d.originalName.toLowerCase().includes(q),
    );
  }, [documents, search]);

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Private files you own. Grant granular VIEW or DOWNLOAD access or
            revoke immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B1221] px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
        >
          <UploadCloud className="h-4 w-4" />
          Upload File
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter your documents by filename..."
          className="w-full bg-transparent text-sm text-slate-900 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Loading your private vault...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              {search ? "No documents match your filter" : "Your vault is empty"}
            </p>
            {!search && (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="mt-3 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800"
              >
                Upload your first document
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
                  <tr key={doc.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-violet-700" />
                        <span className="max-w-xs truncate">
                          {doc.originalName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {formatMimeLabel(doc.mimeType)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatBytes(doc.size)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          doc.activeShareCount > 0
                            ? "bg-violet-100 text-violet-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {doc.activeShareCount || 0} active
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDateTime(doc.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewerDoc(doc)}
                          title="View"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(doc)}
                          title="Download"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShareDoc(doc)}
                          title="Share & Permissions"
                          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Share
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          title="Delete permanently"
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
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
