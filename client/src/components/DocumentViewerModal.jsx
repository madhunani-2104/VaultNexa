import { useEffect, useState } from "react";
import { Download, Lock, ShieldAlert, X, FileText } from "lucide-react";
import { fetchDocumentBlob } from "../lib/api";
import { formatBytes, formatMimeLabel } from "../lib/format";
import { useToast } from "../context/useToast";

export default function DocumentViewerModal({
  document,
  permission = "VIEW",
  isOwner = false,
  onClose,
}) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [textContent, setTextContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const toast = useToast();

  const canDownload = isOwner || permission === "DOWNLOAD";

  useEffect(() => {
    if (!document) return undefined;
    let active = true;
    let createdUrl = null;

    async function load() {
      setLoading(true);
      setError("");
      setTextContent("");
      try {
        const { blob, contentType } = await fetchDocumentBlob(
          document.id,
          "view",
        );
        if (!active) return;
        if (contentType.startsWith("text/plain")) {
          const text = await blob.text();
          if (active) setTextContent(text);
        } else {
          createdUrl = URL.createObjectURL(blob);
          setBlobUrl(createdUrl);
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load document");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [document]);

  if (!document) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const { blob } = await fetchDocumentBlob(document.id, "download");
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = document.originalName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Document downloaded");
    } catch (err) {
      toast.error(err.message || "Download denied");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#0B1221] px-5 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600/25 text-violet-300">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">
                {document.originalName}
              </h2>
              <p className="text-xs text-slate-400">
                {formatMimeLabel(document.mimeType)} •{" "}
                {formatBytes(document.size)} • Access:{" "}
                <span className="font-semibold text-violet-300">
                  {isOwner ? "OWNER" : permission}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {canDownload ? (
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading || Boolean(error)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {downloading ? "Downloading..." : "Download"}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300">
                <Lock className="h-3.5 w-3.5 text-violet-300" />
                View-Only (Download Locked)
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Close viewer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-violet-600 border-t-transparent" />
                <p className="mt-3 text-sm font-medium text-slate-600">
                  Streaming authorized document...
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center">
              <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
                <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Access Denied or Unavailable
                </h3>
                <p className="mt-1 text-sm text-slate-600">{error}</p>
              </div>
            </div>
          ) : document.mimeType === "text/plain" ? (
            <pre className="mx-auto max-w-4xl whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-6 font-mono text-sm leading-relaxed text-slate-800 shadow-xs">
              {textContent}
            </pre>
          ) : document.mimeType === "application/pdf" ? (
            <iframe
              src={blobUrl}
              title={document.originalName}
              className="h-full w-full rounded-xl border border-slate-200 bg-white shadow-xs"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <img
                src={blobUrl}
                alt={document.originalName}
                className="max-h-full max-w-full rounded-xl border border-slate-200 bg-white object-contain shadow-md"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
