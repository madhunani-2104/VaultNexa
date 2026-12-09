import { Fragment, useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { auditApi, extractErrorMessage } from "../lib/api";
import { formatDateTime, truncateHash } from "../lib/format";
import { useToast } from "../context/useToast";
import { ActionBadge } from "../components/ActionBadge";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";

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
  const [expandedId, setExpandedId] = useState(null);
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#171923] sm:text-2xl">
            Audit Trail
          </h1>
          <p className="mt-0.5 text-sm text-[#737B89]">
            Monitor every security-sensitive action in your vault.
          </p>
        </div>

        <button
          type="button"
          onClick={() => runVerification(true)}
          disabled={verifying}
          className="inline-flex items-center gap-2 rounded-lg bg-[#07845E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066B4D] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${verifying ? "animate-spin" : ""}`}
          />
          {verifying ? "Verifying Chain..." : "Verify Hash Chain"}
        </button>
      </div>

      {/* Verification Card */}
      {loading && !chainStatus ? (
        <div className="h-24 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
      ) : chainStatus ? (
        <div
          className={`rounded-xl border p-5 ${
            chainStatus.valid
              ? "border-emerald-200 bg-emerald-50/60 text-[#171923]"
              : "border-rose-300 bg-rose-50 text-[#171923]"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {chainStatus.valid ? (
                <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#16A36A]" />
              ) : (
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#DC4545]" />
              )}
              <div>
                <p className="text-sm font-bold">
                  {chainStatus.valid
                    ? "Cryptographic Integrity: VALID"
                    : `Cryptographic Integrity: INVALID (Sequence #${chainStatus.brokenAtSequence})`}
                </p>
                <p className="mt-1 text-xs text-[#737B89]">
                  Verified{" "}
                  <span className="font-semibold text-[#171923]">
                    {chainStatus.verifiedEntries}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#171923]">
                    {chainStatus.totalEntries}
                  </span>{" "}
                  entries • Latest SHA-256 hash:{" "}
                  <code className="rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#171923]">
                    {truncateHash(chainStatus.latestHash, 12)}
                  </code>
                </p>
              </div>
            </div>
            <span className="text-xs text-[#737B89]">
              Last verified: {formatDateTime(chainStatus.checkedAt)}
            </span>
          </div>
        </div>
      ) : null}

      {/* Activity Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {ACTIONS.map((act) => (
            <button
              key={act || "ALL"}
              type="button"
              onClick={() => setActionFilter(act)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                actionFilter === act
                  ? "bg-[#07845E] text-white"
                  : "border border-[#E5E7EB] bg-white text-[#737B89] hover:bg-[#F8F9FB] hover:text-[#171923]"
              }`}
            >
              {act || "ALL"}
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-[#737B89]">
          {pagination.total} scoped records
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#DC4545]">
          {error}
        </div>
      )}

      {/* Audit Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No audit events found"
            description="Try selecting a different action filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E7EB] bg-[#F8F9FB] font-semibold uppercase tracking-wide text-[#737B89]">
                <tr>
                  <th className="px-4 py-3.5">Sequence</th>
                  <th className="px-4 py-3.5">Action</th>
                  <th className="px-4 py-3.5">Actor</th>
                  <th className="px-4 py-3.5">Document</th>
                  <th className="px-4 py-3.5">SHA-256 Hash</th>
                  <th className="px-4 py-3.5">Timestamp</th>
                  <th className="px-3 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => {
                  const isExpanded = expandedId === entry.id;
                  return (
                    <Fragment key={entry.id}>
                      <tr className="transition-colors hover:bg-[#F8F9FB]">
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#171923]">
                          #{entry.sequence}
                        </td>
                        <td className="px-4 py-3">
                          <ActionBadge action={entry.action} />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#171923]">
                            {entry.actor?.name || "System"}
                          </p>
                          <p className="text-[11px] text-[#737B89]">
                            {entry.actor?.email}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#171923]">
                          {entry.document?.originalName ||
                            (entry.rawDocumentId
                              ? `Deleted (${entry.rawDocumentId.slice(-6)})`
                              : "—")}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#737B89]">
                          <div>H: {truncateHash(entry.hash, 8)}</div>
                          <div className="text-slate-400">
                            P: {truncateHash(entry.previousHash, 8)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#737B89]">
                          {formatDateTime(entry.timestamp)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : entry.id)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#737B89] hover:text-[#171923]"
                            aria-label="Toggle hash details"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#F8F9FB]">
                          <td colSpan={7} className="px-5 py-3">
                            <div className="grid gap-2 font-mono text-[11px] text-[#171923] sm:grid-cols-2">
                              <div className="rounded-lg border border-[#E5E7EB] bg-white p-2.5">
                                <span className="block font-sans text-[10px] font-semibold uppercase text-[#737B89]">
                                  Current Entry SHA-256 Hash
                                </span>
                                <span className="mt-1 block break-all">
                                  {entry.hash}
                                </span>
                              </div>
                              <div className="rounded-lg border border-[#E5E7EB] bg-white p-2.5">
                                <span className="block font-sans text-[10px] font-semibold uppercase text-[#737B89]">
                                  Previous Entry SHA-256 Hash
                                </span>
                                <span className="mt-1 block break-all text-[#737B89]">
                                  {entry.previousHash}
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F8F9FB] px-4 py-3">
            <span className="text-xs text-[#737B89]">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadLogs(pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#171923] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadLogs(pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#171923] disabled:opacity-40"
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
