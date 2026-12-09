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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Tamper-Evident Audit Trail
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Every security-sensitive action is recorded in a cryptographically
            linked ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={() => runVerification(true)}
          disabled={verifying}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${verifying ? "animate-spin" : ""}`}
          />
          {verifying ? "Verifying Chain..." : "Verify Hash Chain"}
        </button>
      </div>

      {/* Top Verification Card */}
      {loading && !chainStatus ? (
        <div className="h-24 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
      ) : chainStatus ? (
        <div
          className={`rounded-xl border p-5 ${
            chainStatus.valid
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
              : "border-rose-300 bg-rose-50 text-rose-950"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {chainStatus.valid ? (
                <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#10B981]" />
              ) : (
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#EF4444]" />
              )}
              <div>
                <p className="text-sm font-bold">
                  {chainStatus.valid
                    ? "Cryptographic Integrity: VALID"
                    : `Integrity Violation Detected at Sequence #${chainStatus.brokenAtSequence}`}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Verified{" "}
                  <span className="font-semibold text-[#0F172A]">
                    {chainStatus.verifiedEntries}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#0F172A]">
                    {chainStatus.totalEntries}
                  </span>{" "}
                  entries • Latest hash:{" "}
                  <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] text-[#0F172A]">
                    {truncateHash(chainStatus.latestHash, 12)}
                  </code>
                </p>
              </div>
            </div>
            <span className="text-xs text-[#64748B]">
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
                  ? "bg-[#111827] text-white"
                  : "border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
              }`}
            >
              {act || "ALL"}
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-[#64748B]">
          {pagination.total} scoped records
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#EF4444]">
          {error}
        </div>
      )}

      {/* Audit Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-12 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#64748B]">
            No audit events found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-4 py-3.5">Sequence</th>
                  <th className="px-4 py-3.5">Action</th>
                  <th className="px-4 py-3.5">Actor</th>
                  <th className="px-4 py-3.5">Document</th>
                  <th className="px-4 py-3.5">SHA-256 Hash Link</th>
                  <th className="px-4 py-3.5">Timestamp</th>
                  <th className="px-3 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => {
                  const isExpanded = expandedId === entry.id;
                  return (
                    <Fragment key={entry.id}>
                      <tr className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#0F172A]">
                          #{entry.sequence}
                        </td>
                        <td className="px-4 py-3">
                          <ActionBadge action={entry.action} />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#0F172A]">
                            {entry.actor?.name || "System"}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {entry.actor?.email}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#0F172A]">
                          {entry.document?.originalName ||
                            (entry.rawDocumentId
                              ? `Deleted (${entry.rawDocumentId.slice(-6)})`
                              : "—")}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#64748B]">
                          <div>H: {truncateHash(entry.hash, 8)}</div>
                          <div className="text-slate-400">
                            P: {truncateHash(entry.previousHash, 8)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">
                          {formatDateTime(entry.timestamp)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : entry.id)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] px-2 py-1 text-[11px] font-medium text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
                            aria-label="Toggle full hash details"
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
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={7} className="px-5 py-3">
                            <div className="grid gap-2 font-mono text-[11px] text-[#0F172A] sm:grid-cols-2">
                              <div className="rounded-lg border border-[#E2E8F0] bg-white p-2.5">
                                <span className="block text-[10px] font-sans font-semibold uppercase text-[#64748B]">
                                  Current Entry SHA-256 Hash
                                </span>
                                <span className="mt-1 block break-all">
                                  {entry.hash}
                                </span>
                              </div>
                              <div className="rounded-lg border border-[#E2E8F0] bg-white p-2.5">
                                <span className="block text-[10px] font-sans font-semibold uppercase text-[#64748B]">
                                  Previous Entry SHA-256 Hash
                                </span>
                                <span className="mt-1 block break-all text-[#64748B]">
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
          <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
            <span className="text-xs text-[#64748B]">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadLogs(pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadLogs(pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] disabled:opacity-40"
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
