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
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Upload Private Document
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Validated by MIME, extension, and file signature before private
              storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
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
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              dragging
                ? "border-violet-500 bg-violet-50/70"
                : "border-slate-300 bg-slate-50 hover:border-violet-400 hover:bg-violet-50/30"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-800">
              Click to choose a file or drag and drop
            </p>
            <p className="mt-1 text-xs text-slate-500">
              PDF, PNG, JPEG, WebP, or TXT • Max 10 MB
            </p>
          </div>

          {selectedFile && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-5 w-5 shrink-0 text-violet-700" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatBytes(selectedFile.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-200"
              >
                Remove
              </button>
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-violet-600" />
              Zero public URLs exposed
            </span>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={uploading}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {uploading ? "Encrypting & Uploading..." : "Upload Document"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
