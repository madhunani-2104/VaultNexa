import { useCallback, useEffect, useMemo, useState } from "react";
import {
  UploadCloud,
  Search,
  Eye,
  Download,
  Share2,
  Trash2,
  FolderLock,
  MoreVertical,
  Filter,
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
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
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
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [openMenuId, setOpenMenuId] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareDoc, setShareDoc] = useState(null);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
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

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const matchesQuery = !q || d.originalName.toLowerCase().includes(q);
      const matchesType = !mimeFilter || d.mimeType === mimeFilter;
      return matchesQuery && matchesType;
    });
  }, [documents, search, mimeFilter]);

  const allSelected =
    filtered.length > 0 && filtered.every((d) => selectedIds.has(d.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((d) => d.id)));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      await loadDocuments();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete document"));
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    setBulkDeleting(true);
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(ids.map((id) => documentsApi.remove(id)));
      toast.success(`Deleted ${ids.length} document(s) permanently`);
      setSelectedIds(new Set());
      setBulkConfirmOpen(false);
      await loadDocuments();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete some documents"));
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#171923] sm:text-2xl">
            My Documents
          </h1>
          <p className="mt-0.5 text-sm text-[#737B89]">
            Access, manage, and securely share your private files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#07845E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066B4D]"
        >
          <UploadCloud className="h-4 w-4" />
          Upload File
        </button>
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 focus-within:border-[#07845E]">
          <Search className="h-4 w-4 shrink-0 text-[#737B89]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            className="w-full bg-transparent text-sm text-[#171923] focus:outline-none"
          />
        </div>

        <div className="relative flex items-center">
          <Filter className="pointer-events-none absolute left-3 h-4 w-4 text-[#737B89]" />
          <select
            value={mimeFilter}
            onChange={(e) => setMimeFilter(e.target.value)}
            aria-label="Filter documents by type"
            className="rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-8 text-sm font-medium text-[#171923] focus:border-[#07845E] focus:outline-none"
          >
            {TYPE_FILTERS.map((f) => (
              <option key={f.value || "all"} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#DC4545]">
          {error}
        </div>
      )}

      {/* Taskora-Inspired File Management Table */}
      <div className="overflow-visible rounded-xl border border-[#E5E7EB] bg-white">
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderLock}
            title={
              search || mimeFilter
                ? "No matching documents"
                : "No documents in your vault"
            }
            description={
              search || mimeFilter
                ? "Try clearing your search or selecting a different file type."
                : "Upload a PDF, image, or text document to get started."
            }
            action={
              !search &&
              !mimeFilter && (
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#07845E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066B4D]"
                >
                  <UploadCloud className="h-4 w-4" />
                  Upload File
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E7EB] bg-[#F8F9FB] text-xs font-semibold uppercase tracking-wide text-[#737B89]">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all documents"
                      className="h-4 w-4 rounded border-[#E5E7EB] accent-[#07845E]"
                    />
                  </th>
                  <th className="px-4 py-3.5">File Name</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Size</th>
                  <th className="px-4 py-3.5">Active Shares</th>
                  <th className="px-4 py-3.5">Uploaded On</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((doc) => {
                  const isChecked = selectedIds.has(doc.id);
                  const menuOpen = openMenuId === doc.id;
                  return (
                    <tr
                      key={doc.id}
                      className={`transition-colors hover:bg-[#F8F9FB] ${
                        isChecked ? "bg-emerald-50/40" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(doc.id)}
                          aria-label={`Select ${doc.originalName}`}
                          className="h-4 w-4 rounded border-[#E5E7EB] accent-[#07845E]"
                        />
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#171923]">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8F9FB]">
                            <FileTypeIcon mimeType={doc.mimeType} />
                          </div>
                          <button
                            type="button"
                            onClick={() => setViewerDoc(doc)}
                            className="max-w-xs truncate text-left font-medium text-[#171923] hover:text-[#07845E]"
                          >
                            {doc.originalName}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded border border-[#E5E7EB] bg-[#F8F9FB] px-2 py-0.5 text-xs font-medium text-[#171923]">
                          {formatMimeLabel(doc.mimeType)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#737B89]">
                        {formatBytes(doc.size)}
                      </td>
                      <td className="px-4 py-3.5">
                        {doc.activeShareCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#07845E]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#16A36A]" />
                            {doc.activeShareCount} active
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[#737B89]">
                            Private
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#737B89]">
                        {formatDateTime(doc.createdAt)}
                      </td>
                      <td className="relative px-5 py-3.5 text-right">
                        <div
                          className="inline-flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => setShareDoc(doc)}
                            className="hidden items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#171923] transition-colors hover:border-[#07845E] hover:text-[#07845E] sm:inline-flex"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            Share
                          </button>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuId(menuOpen ? null : doc.id)
                              }
                              aria-label="Document actions"
                              className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#737B89] hover:bg-[#F8F9FB] hover:text-[#171923]"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>

                            {menuOpen && (
                              <div className="absolute right-0 z-30 mt-1.5 w-40 rounded-xl border border-[#E5E7EB] bg-white py-1 shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setViewerDoc(doc);
                                  }}
                                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#171923] hover:bg-[#F8F9FB]"
                                >
                                  <Eye className="h-3.5 w-3.5 text-[#737B89]" />
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    handleDownload(doc);
                                  }}
                                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#171923] hover:bg-[#F8F9FB]"
                                >
                                  <Download className="h-3.5 w-3.5 text-[#737B89]" />
                                  Download
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setShareDoc(doc);
                                  }}
                                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#171923] hover:bg-[#F8F9FB]"
                                >
                                  <Share2 className="h-3.5 w-3.5 text-[#07845E]" />
                                  Share
                                </button>
                                <div className="my-1 border-t border-[#E5E7EB]" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(doc);
                                  }}
                                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#DC4545] hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Compact Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-xl border border-[#E5E7EB] bg-[#11111D] px-4 py-2.5 text-white shadow-xl">
          <span className="text-xs font-medium">
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="text-xs text-slate-300 hover:text-white"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setBulkConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC4545] px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Selected
          </button>
        </div>
      )}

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

      <ConfirmDialog
        open={bulkConfirmOpen}
        title={`Delete ${selectedIds.size} selected document(s)?`}
        description="Selected files will be permanently deleted from private storage and all active shares will be terminated."
        confirmLabel="Delete All Selected"
        loading={bulkDeleting}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkConfirmOpen(false)}
      />
    </div>
  );
}
