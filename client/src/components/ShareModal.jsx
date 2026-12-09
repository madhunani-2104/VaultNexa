import { useCallback, useEffect, useState } from "react";
import {
  Share2,
  ShieldOff,
  ShieldCheck,
  X,
  Eye,
  Download,
  Mail,
} from "lucide-react";
import { documentsApi, extractErrorMessage } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { useToast } from "../context/useToast";
import ConfirmDialog from "./ConfirmDialog";

export default function ShareModal({ document, onClose, onUpdated }) {
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [permission, setPermission] = useState("VIEW");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const toast = useToast();

  const loadShares = useCallback(async () => {
    if (!document) return;
    setLoading(true);
    setError("");
    try {
      const list = await documentsApi.listShares(document.id);
      setShares(list);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load shares"));
    } finally {
      setLoading(false);
    }
  }, [document]);

  useEffect(() => {
    if (!document) return undefined;
    let active = true;
    documentsApi
      .listShares(document.id)
      .then((list) => {
        if (active) {
          setShares(list);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Failed to load shares"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [document]);

  if (!document) return null;

  const handleShare = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await documentsApi.share(document.id, {
        recipientEmail,
        permission,
      });
      toast.success(`Access (${permission}) granted to ${recipientEmail}`);
      setRecipientEmail("");
      await loadShares();
      onUpdated?.();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to share document"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await documentsApi.revokeShare(document.id, revokeTarget.id);
      toast.success("Access revoked immediately");
      setRevokeTarget(null);
      await loadShares();
      onUpdated?.();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to revoke access"));
    } finally {
      setRevoking(false);
    }
  };

  const activeShares = shares.filter((s) => !s.revokedAt);
  const revokedShares = shares.filter((s) => s.revokedAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-[#07845E]">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Share Document
              </h2>
              <p className="max-w-sm truncate text-xs text-[#64748B]">
                {document.originalName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
            aria-label="Close share modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleShare}
          className="mt-5 space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">
              Recipient email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="colleague@company.com"
                className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">
              Permission level
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPermission("VIEW")}
                className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-all ${
                  permission === "VIEW"
                    ? "border-[#07845E] bg-emerald-50/60 ring-1 ring-[#07845E]"
                    : "border-[#E5E7EB] bg-white hover:border-slate-300"
                }`}
              >
                <Eye
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    permission === "VIEW" ? "text-[#07845E]" : "text-[#737B89]"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-[#171923]">VIEW</p>
                  <p className="text-[11px] text-[#737B89]">
                    Preview only; download blocked
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPermission("DOWNLOAD")}
                className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-all ${
                  permission === "DOWNLOAD"
                    ? "border-[#07845E] bg-emerald-50/60 ring-1 ring-[#07845E]"
                    : "border-[#E5E7EB] bg-white hover:border-slate-300"
                }`}
              >
                <Download
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    permission === "DOWNLOAD"
                      ? "text-[#07845E]"
                      : "text-[#737B89]"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-[#171923]">
                    DOWNLOAD
                  </p>
                  <p className="text-[11px] text-[#737B89]">
                    Preview and file download
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-950">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A36A]" />
            <span>
              Access is checked on every request. You remain in control and can
              revoke access at any time.
            </span>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC4545]">{error}</p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#07845E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066B4D] disabled:opacity-50"
            >
              {submitting ? "Granting..." : "Grant Access"}
            </button>
          </div>
        </form>

        <div className="mt-5 max-h-56 overflow-y-auto">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Active Recipients ({activeShares.length})
          </h3>
          {loading ? (
            <div className="py-5 text-center text-sm text-[#64748B]">
              Loading access policy...
            </div>
          ) : activeShares.length === 0 ? (
            <div className="mt-2 rounded-lg border border-dashed border-[#E2E8F0] py-4 text-center text-xs text-[#64748B]">
              Private — only you can access this document.
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
              {activeShares.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#0F172A]">
                      {s.recipient?.name || "Unknown"}
                    </p>
                    <p className="truncate text-xs text-[#64748B]">
                      {s.recipient?.email} • Shared {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        s.permission === "DOWNLOAD"
                          ? "bg-indigo-50 text-[#4F46E5]"
                          : "bg-slate-100 text-[#64748B]"
                      }`}
                    >
                      {s.permission === "DOWNLOAD" ? (
                        <Download className="h-3 w-3" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                      {s.permission}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevokeTarget(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-[#EF4444] hover:bg-rose-100"
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      Revoke
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {revokedShares.length > 0 && (
            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Revoked History ({revokedShares.length})
              </h4>
              <ul className="mt-1.5 space-y-1">
                {revokedShares.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#64748B]"
                  >
                    <span className="truncate">{s.recipient?.email}</span>
                    <span>Revoked {formatDateTime(s.revokedAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke access immediately?"
        description={`"${revokeTarget?.recipient?.email}" will immediately lose access to "${document.originalName}", including any open or previously used document links.`}
        confirmLabel="Revoke Access"
        loading={revoking}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
