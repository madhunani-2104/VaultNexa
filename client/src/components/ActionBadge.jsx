import { FileText, Image as ImageIcon, FileCode2, File } from "lucide-react";

const ACTION_STYLES = {
  LOGIN: "bg-sky-50 text-sky-700 border-sky-200",
  LOGOUT: "bg-slate-100 text-slate-700 border-slate-200",
  UPLOAD: "bg-indigo-50 text-indigo-700 border-indigo-200",
  SHARE: "bg-violet-50 text-violet-700 border-violet-200",
  REVOKE: "bg-amber-50 text-amber-700 border-amber-200",
  VIEW: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DOWNLOAD: "bg-blue-50 text-blue-700 border-blue-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
};

export function ActionBadge({ action }) {
  const style =
    ACTION_STYLES[action] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${style}`}
    >
      {action}
    </span>
  );
}

export function FileTypeIcon({ mimeType, className = "h-4 w-4" }) {
  if (mimeType === "application/pdf") {
    return <FileText className={`${className} text-rose-600`} />;
  }
  if (mimeType?.startsWith("image/")) {
    return <ImageIcon className={`${className} text-indigo-600`} />;
  }
  if (mimeType === "text/plain") {
    return <FileCode2 className={`${className} text-slate-600`} />;
  }
  return <File className={`${className} text-slate-500`} />;
}
