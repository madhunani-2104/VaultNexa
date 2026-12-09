import { useCallback, useEffect, useState } from "react";
import { Eye, Download, Lock, Users } from "lucide-react";
import {
  documentsApi,
  extractErrorMessage,
  fetchDocumentBlob,
} from "../lib/api";
import { formatBytes, formatDateTime, formatMimeLabel } from "../lib/format";
import { useToast } from "../context/useToast";
import DocumentViewerModal from "../components/DocumentViewerModal";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import { FileTypeIcon } from "../components/ActionBadge";

export default function SharedWithMePage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewerItem, setViewerItem] = useState(null);
  const toast = useToast();

  const loadShared = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await documentsApi.listShared();
      setItems(list);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load shared documents"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    documentsApi
      .listShared()
      .then((list) => {
        if (active) {
          setItems(list);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Failed to load shared documents"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async (item) => {
    try {
      const { blob } = await fetchDocumentBlob(item.document.id, "download");
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = item.document.originalName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded "${item.document.originalName}"`);
    } catch (err) {
      toast.error(err.message || "Download denied");
      loadShared();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#171923] sm:text-2xl">
          Shared With Me
        </h1>
        <p className="mt-0.5 text-sm text-[#737B89]">
          Documents securely shared with your account.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#DC4545]">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No documents shared with you"
            description="When another user grants you VIEW or DOWNLOAD access, their document will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E7EB] bg-[#F8F9FB] text-xs font-semibold uppercase tracking-wide text-[#737B89]">
                <tr>
                  <th className="px-5 py-3.5">Document</th>
                  <th className="px-4 py-3.5">Owner</th>
                  <th className="px-4 py-3.5">Permission</th>
                  <th className="px-4 py-3.5">Shared Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const canDownload = item.permission === "DOWNLOAD";
                  return (
                    <tr
                      key={item.shareId}
                      className="transition-colors hover:bg-[#F8F9FB]"
                    >
                      <td className="px-5 py-3.5 font-medium text-[#171923]">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8F9FB]">
                            <FileTypeIcon mimeType={item.document.mimeType} />
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-xs truncate font-medium text-[#171923]">
                              {item.document.originalName}
                            </p>
                            <p className="text-xs text-[#737B89]">
                              {formatMimeLabel(item.document.mimeType)} •{" "}
                              {formatBytes(item.document.size)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#171923]">
                          {item.owner?.name || "Owner"}
                        </p>
                        <p className="text-xs text-[#737B89]">
                          {item.owner?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            canDownload
                              ? "bg-emerald-50 text-[#07845E]"
                              : "bg-slate-100 text-[#737B89]"
                          }`}
                        >
                          {canDownload ? (
                            <Download className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                          {item.permission}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#737B89]">
                        {formatDateTime(item.sharedAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#16A36A]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#16A36A]" />
                          Active
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewerItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#07845E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066B4D]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>

                          {canDownload ? (
                            <button
                              type="button"
                              onClick={() => handleDownload(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#171923] transition-colors hover:border-[#07845E] hover:text-[#07845E]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          ) : (
                            <span
                              title="Download restricted by owner (VIEW permission only)"
                              className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1.5 text-xs font-medium text-[#737B89]"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              Locked
                            </span>
                          )}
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

      <DocumentViewerModal
        document={viewerItem?.document || null}
        permission={viewerItem?.permission || "VIEW"}
        isOwner={false}
        onClose={() => {
          setViewerItem(null);
          loadShared();
        }}
      />
    </div>
  );
}
