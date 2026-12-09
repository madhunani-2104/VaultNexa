import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { auditApi, extractErrorMessage } from "../lib/api";
import { formatDateTime, truncateHash } from "../lib/format";
import { useToast } from "../context/useToast";

const ACTIONS = [
  "",
  "LOGIN",
  "LOGOUT",
  "UPLOAD",
  "SHARE",
  "REVOKE",
  "VIEW",
  "DOWNLOAD",
  "DELETE",
];

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [chainStatus, setChainStatus] = useState(null);
  const [error, setError] = useState("");
  const toast = useToast();

  const loadLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError("");
      try {
        const params = { page, limit: 20 };
        if (actionFilter) params.action = actionFilter;
        const res = await auditApi.list(params);
        setLogs(res.logs);
        setPagination(res.pagination);
      } catch (err) {
        setError(extractErrorMessage(err, "Failed to load audit logs"));
      } finally {
        setLoading(false);
      }
    },
    [actionFilter],
  );

  const runVerification = useCallback(
    async (showToast = false) => {
      setVerifying(true);
      try {
        const res = await auditApi.verify();
        setChainStatus(res);
        if (showToast) {
          if (res.valid) {
            toast.success(
              `Hash chain verified (${res.verifiedEntries} entries intact)`,
            );
          } else {
            toast.error(
              `Tampering detected at sequence #${res.brokenAtSequence}`,
            );
          }
        }
      } catch (err) {
        toast.error(extractErrorMessage(err, "Verification failed"));
      } finally {
        setVerifying(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    let active = true;
    const params = { page: 1, limit: 20 };
    if (actionFilter) params.action = actionFilter;
    Promise.all([auditApi.list(params), auditApi.verify()])
      .then(([listRes, verifyRes]) => {
        if (active) {
          setLogs(listRes.logs);
          setPagination(listRes.pagination);
          setChainStatus(verifyRes);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Failed to load audit logs"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tamper-Evident Audit Trail
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Append-only security ledger linked by sequential SHA-256 hashes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => runVerification(true)}
          disabled={verifying}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${verifying ? "animate-spin" : ""}`}
          />
          {verifying ? "Verifying Chain..." : "Verify Hash Chain"}
        </button>
      </div>

      {chainStatus && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
            chainStatus.valid
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            {chainStatus.valid ? (
              <ShieldCheck className="h-6 w-6 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-6 w-6 text-rose-600" />
            )}
            <div>
              <p className="text-sm font-bold">
                {chainStatus.valid
                  ? "Cryptographic Integrity: VALID"
                  : `Integrity Violation Detected at Sequence #${chainStatus.brokenAtSequence}`}
              </p>
              <p className="text-xs opacity-85">
                Verified {chainStatus.verifiedEntries} of{" "}
                {chainStatus.totalEntries} ledger entries • Latest Hash:{" "}
                <code className="font-mono">
                  {truncateHash(chainStatus.latestHash, 10)}
                </code>
              </p>
            </div>
          </div>
          <span className="text-xs opacity-75">
            Checked {formatDateTime(chainStatus.checkedAt)}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {ACTIONS.map((act) => (
            <button
              key={act || "ALL"}
              type="button"
              onClick={() => setActionFilter(act)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                actionFilter === act
                  ? "bg-[#0B1221] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {act || "ALL"}
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-slate-500">
          {pagination.total} scoped records
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Loading audit ledger...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            No audit events found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Seq</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">SHA-256 Link</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                      #{entry.sequence}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[#0B1221] px-2 py-0.5 text-[10px] font-bold tracking-wider text-violet-300">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {entry.actor?.name || "System"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {entry.actor?.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {entry.document?.originalName ||
                        (entry.rawDocumentId
                          ? `Deleted (${entry.rawDocumentId.slice(-6)})`
                          : "—")}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      <div>H: {truncateHash(entry.hash, 8)}</div>
                      <div className="text-slate-400">
                        P: {truncateHash(entry.previousHash, 8)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(entry.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs text-slate-600">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadLogs(pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadLogs(pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
