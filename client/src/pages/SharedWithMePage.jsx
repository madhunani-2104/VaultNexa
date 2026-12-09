import { useCallback, useEffect, useState } from "react";
import { Eye, Download, Lock, Users, FileText } from "lucide-react";
import {
  documentsApi,
  extractErrorMessage,
  fetchDocumentBlob,
} from "../lib/api";
import { formatBytes, formatDateTime, formatMimeLabel } from "../lib/format";
import { useToast } from "../context/useToast";
import DocumentViewerModal from "../components/DocumentViewerModal";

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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Shared With Me
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Documents shared with you. Access permissions are re-verified on every
          request.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Loading shared documents...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No active documents shared with you
            </p>
            <p className="mt-1 text-xs text-slate-500">
              When someone shares a document with your email, it appears here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Document</th>
                  <th className="px-4 py-3.5">Owner</th>
                  <th className="px-4 py-3.5">Type & Size</th>
                  <th className="px-4 py-3.5">Permission</th>
                  <th className="px-4 py-3.5">Shared</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const canDownload = item.permission === "DOWNLOAD";
                  return (
                    <tr key={item.shareId} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-violet-700" />
                          <span className="max-w-xs truncate">
                            {item.document.originalName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">
                          {item.owner?.name || "Owner"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.owner?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {formatMimeLabel(item.document.mimeType)} •{" "}
                        {formatBytes(item.document.size)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            canDownload
                              ? "bg-violet-100 text-violet-800"
                              : "bg-slate-100 text-slate-700"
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
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatDateTime(item.sharedAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewerItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1221] px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>

                          {canDownload ? (
                            <button
                              type="button"
                              onClick={() => handleDownload(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          ) : (
                            <span
                              title="Download restricted by owner (VIEW permission only)"
                              className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-400"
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
