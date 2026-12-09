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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Shared With Me
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Documents others have securely shared with you.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#EF4444]">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-12 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
              <Users className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#0F172A]">
              No active documents shared with you
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              When another user grants you VIEW or DOWNLOAD access, their
              document will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3.5">Document</th>
                  <th className="px-4 py-3.5">Owner</th>
                  <th className="px-4 py-3.5">Permission</th>
                  <th className="px-4 py-3.5">Shared</th>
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
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5 font-medium text-[#0F172A]">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
                            <FileTypeIcon mimeType={item.document.mimeType} />
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-xs truncate font-medium text-[#0F172A]">
                              {item.document.originalName}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {formatMimeLabel(item.document.mimeType)} •{" "}
                              {formatBytes(item.document.size)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#0F172A]">
                          {item.owner?.name || "Owner"}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {item.owner?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            canDownload
                              ? "bg-indigo-50 text-[#4F46E5]"
                              : "bg-slate-100 text-[#64748B]"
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
                      <td className="px-4 py-3.5 text-xs text-[#64748B]">
                        {formatDateTime(item.sharedAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                          Active
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewerItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>

                          {canDownload ? (
                            <button
                              type="button"
                              onClick={() => handleDownload(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          ) : (
                            <span
                              title="Download restricted by owner (VIEW permission only)"
                              className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-[#E2E8F0] bg-slate-100 px-3 py-1.5 text-xs font-medium text-[#64748B]"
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
