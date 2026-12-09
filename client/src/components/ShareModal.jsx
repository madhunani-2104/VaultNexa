import { useCallback, useEffect, useState } from "react";
import { Share2, ShieldOff, UserPlus, X, Eye, Download } from "lucide-react";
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
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Manage Document Access
              </h2>
              <p className="max-w-sm truncate text-xs text-slate-500">
                {document.originalName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleShare} className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Grant Access to Registered User
          </label>
          <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
            <select
              value={permission}
              onChange={(e) => setPermission(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-violet-600 focus:outline-none"
            >
              <option value="VIEW">VIEW only</option>
              <option value="DOWNLOAD">VIEW & DOWNLOAD</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? "Sharing..." : "Share"}
            </button>
          </div>
          {error && (
            <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
          )}
        </form>

        <div className="mt-5 max-h-72 overflow-y-auto">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Active Recipients ({activeShares.length})
          </h3>
          {loading ? (
            <div className="py-6 text-center text-sm text-slate-500">
              Loading access policy...
            </div>
          ) : activeShares.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-slate-200 py-5 text-center text-sm text-slate-500">
              Private — only you can access this document.
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {activeShares.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {s.recipient?.name || "Unknown"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {s.recipient?.email} • Shared {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        s.permission === "DOWNLOAD"
                          ? "bg-violet-100 text-violet-800"
                          : "bg-slate-100 text-slate-700"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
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
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Revoked History ({revokedShares.length})
              </h4>
              <ul className="mt-1.5 space-y-1">
                {revokedShares.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-500"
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
