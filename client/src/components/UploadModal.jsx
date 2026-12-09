import { useRef, useState } from "react";
import { UploadCloud, FileText, X, ShieldCheck } from "lucide-react";
import { documentsApi, extractErrorMessage } from "../lib/api";
import { formatBytes } from "../lib/format";
import { useToast } from "../context/useToast";

const ACCEPTED = ".pdf,.png,.jpg,.jpeg,.webp,.txt";

export default function UploadModal({ open, onClose, onUploaded }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  if (!open) return null;

  const handleFile = (file) => {
    setError("");
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("File exceeds maximum allowed size of 10 MB.");
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a document to upload.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const doc = await documentsApi.upload(selectedFile);
      toast.success(`"${doc.originalName}" uploaded to private vault`);
      setSelectedFile(null);
      onUploaded?.(doc);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xl transition-all"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Upload Private Document
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Verified by MIME type, extension, and file signature before
              private storage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
            aria-label="Close upload modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              dragging
                ? "border-[#4F46E5] bg-indigo-50/70"
                : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-indigo-300"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#0F172A]">
              Drag and drop your document here
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              PDF, PNG, JPEG, WebP, or TXT • Max 10 MB
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="mt-4 inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5]"
            >
              Browse Files
            </button>
          </div>

          {selectedFile && (
            <div className="mt-4 flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-5 w-5 shrink-0 text-[#4F46E5]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#0F172A]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {formatBytes(selectedFile.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setSelectedFile(null)}
                className="rounded px-2 py-1 text-xs font-medium text-[#64748B] hover:bg-slate-200 disabled:opacity-40"
              >
                Remove
              </button>
            </div>
          )}

          {uploading && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#4F46E5]">
                <span>Validating signature & uploading to private vault...</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-[#4F46E5]" />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-[#EF4444]">
              {error}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
              Zero public URLs exposed
            </span>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={uploading}
                className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
              >
                {uploading ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
