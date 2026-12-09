import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileLock2,
  Users,
  Share2,
  ShieldCheck,
  ShieldAlert,
  UploadCloud,
  ArrowRight,
  Eye,
} from "lucide-react";
import { auditApi, documentsApi, extractErrorMessage } from "../lib/api";
import { formatBytes, formatDateTime, formatMimeLabel } from "../lib/format";
import { useAuth } from "../context/useAuth";
import UploadModal from "../components/UploadModal";
import DocumentViewerModal from "../components/DocumentViewerModal";
import { ActionBadge, FileTypeIcon } from "../components/ActionBadge";

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [chain, setChain] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewerDoc, setViewerDoc] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, verifyRes] = await Promise.all([
        documentsApi.dashboardStats(),
        auditApi.verify(),
      ]);
      setData(statsRes);
      setChain(verifyRes);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([documentsApi.dashboardStats(), auditApi.verify()])
      .then(([statsRes, verifyRes]) => {
        if (active) {
          setData(statsRes);
          setChain(verifyRes);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Failed to load dashboard"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const statCards = [
    {
      label: "My Documents",
      sub: "Private vault files",
      value: data?.stats?.myDocumentsCount ?? 0,
      icon: FileLock2,
      to: "/documents",
    },
    {
      label: "Shared With Me",
      sub: "Authorized inbound access",
      value: data?.stats?.sharedWithMeCount ?? 0,
      icon: Users,
      to: "/shared",
    },
    {
      label: "Active Shares Given",
      sub: "Live recipient grants",
      value: data?.stats?.activeSharesCount ?? 0,
      icon: Share2,
      to: "/documents",
    },
    {
      label: "Scoped Audit Events",
      sub: "Hash-chained entries",
      value: data?.stats?.auditEventsCount ?? 0,
      icon: ShieldCheck,
      to: "/audit",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {getTimeGreeting()}, {user?.name?.split(" ")[0] || "there"}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Here&apos;s your secure document activity at a glance.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/documents"
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50"
          >
            View Documents
          </Link>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Document
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#EF4444]">
          {error}
        </div>
      )}

      {/* Security Verification Banner */}
      {loading ? (
        <div className="h-16 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
      ) : chain ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3.5 ${
            chain.valid
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
              : "border-rose-300 bg-rose-50 text-rose-950"
          }`}
        >
          <div className="flex items-center gap-3">
            {chain.valid ? (
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#10B981]" />
            ) : (
              <ShieldAlert className="h-5 w-5 shrink-0 text-[#EF4444]" />
            )}
            <div>
              <p className="text-sm font-semibold">
                {chain.valid
                  ? `SHA-256 Audit Chain Verified (${chain.verifiedEntries} entries)`
                  : `Audit Chain Integrity Alert at Sequence #${chain.brokenAtSequence}`}
              </p>
              <p className="text-xs text-[#64748B]">
                {chain.valid
                  ? "Every logged security event matches its sequential cryptographic hash link."
                  : chain.reason}
              </p>
            </div>
          </div>
          <Link
            to="/audit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/70 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-emerald-50"
          >
            Inspect Ledger
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {/* Statistics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-xl border border-[#E2E8F0] bg-white p-5 transition-all hover:border-indigo-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  {card.label}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5] transition-colors group-hover:bg-[#4F46E5] group-hover:text-white">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              {loading ? (
                <div className="mt-3 h-8 w-16 animate-pulse rounded bg-slate-100" />
              ) : (
                <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-[#0F172A]">
                  {card.value}
                </p>
              )}
              <p className="mt-1 text-xs text-[#64748B]">{card.sub}</p>
            </Link>
          );
        })}
      </div>

      {/* Main Content Split */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Vault Documents */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Recent Vault Documents
            </h2>
            <Link
              to="/documents"
              className="text-xs font-semibold text-[#4F46E5] hover:text-indigo-700"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 animate-pulse rounded-lg bg-slate-100"
                />
              ))}
            </div>
          ) : !data?.recentDocuments?.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#E2E8F0] py-10 text-center">
              <p className="text-sm font-medium text-[#0F172A]">
                No documents uploaded yet
              </p>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="mt-2 text-xs font-semibold text-[#4F46E5] hover:underline"
              >
                Upload your first private document
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentDocuments.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
                      <FileTypeIcon mimeType={doc.mimeType} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0F172A]">
                        {doc.originalName}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {formatMimeLabel(doc.mimeType)} •{" "}
                        {formatBytes(doc.size)} •{" "}
                        {formatDateTime(doc.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewerDoc(doc)}
                    title="Quick View"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Security Activity */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Recent Security Activity
            </h2>
            <Link
              to="/audit"
              className="text-xs font-semibold text-[#4F46E5] hover:text-indigo-700"
            >
              Full ledger
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 animate-pulse rounded-lg bg-slate-100"
                />
              ))}
            </div>
          ) : !data?.recentAudit?.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#E2E8F0] py-10 text-center text-sm text-[#64748B]">
              No security events recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentAudit.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <ActionBadge action={item.action} />
                      <span className="font-mono text-xs text-[#64748B]">
                        #{item.sequence}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#64748B]">
                      <span className="font-medium text-[#0F172A]">
                        {item.actor?.email || "User"}
                      </span>
                      {item.document?.originalName
                        ? ` • ${item.document.originalName}`
                        : item.rawDocumentId
                          ? " • Deleted Document"
                          : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#64748B]">
                    {formatDateTime(item.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={loadDashboard}
      />

      <DocumentViewerModal
        document={viewerDoc}
        permission="OWNER"
        isOwner
        onClose={() => setViewerDoc(null)}
      />
    </div>
  );
}
