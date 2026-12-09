import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileLock2,
  Users,
  Share2,
  ShieldCheck,
  UploadCloud,
  ArrowRight,
  FileText,
} from "lucide-react";
import { auditApi, documentsApi, extractErrorMessage } from "../lib/api";
import { formatBytes, formatDateTime, formatMimeLabel } from "../lib/format";
import UploadModal from "../components/UploadModal";
import DocumentViewerModal from "../components/DocumentViewerModal";

export default function DashboardPage() {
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
      value: data?.stats?.myDocumentsCount ?? 0,
      icon: FileLock2,
      to: "/documents",
      accent: "bg-slate-900 text-white",
    },
    {
      label: "Shared With Me",
      value: data?.stats?.sharedWithMeCount ?? 0,
      icon: Users,
      to: "/shared",
      accent: "bg-violet-100 text-violet-700",
    },
    {
      label: "Active Shares Given",
      value: data?.stats?.activeSharesCount ?? 0,
      icon: Share2,
      to: "/documents",
      accent: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "Scoped Audit Events",
      value: data?.stats?.auditEventsCount ?? 0,
      icon: ShieldCheck,
      to: "/audit",
      accent: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1221] via-[#131C35] to-[#2E1065] p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero-Trust Document Vault
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Security Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Manage private files, enforce VIEW or DOWNLOAD permissions, and
              audit every access in real time.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/documents"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs hover:bg-white/15"
            >
              My Documents
            </Link>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-950/40 hover:bg-violet-500"
            >
              <UploadCloud className="h-4 w-4" />
              Upload Document
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {chain && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 ${
            chain.valid
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
              : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            <ShieldCheck
              className={`h-5 w-5 ${
                chain.valid ? "text-emerald-600" : "text-rose-600"
              }`}
            />
            <div>
              <p className="text-sm font-semibold">
                {chain.valid
                  ? `SHA-256 Audit Chain Verified (${chain.verifiedEntries} entries)`
                  : `Audit Chain Integrity Alert at sequence #${chain.brokenAtSequence}`}
              </p>
              <p className="text-xs opacity-80">
                {chain.valid
                  ? "Every logged action matches its sequential cryptographic hash link."
                  : chain.reason}
              </p>
            </div>
          </div>
          <Link
            to="/audit"
            className="inline-flex items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline"
          >
            Inspect Ledger <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-violet-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : card.value}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Documents */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Vault Documents
            </h2>
            <Link
              to="/documents"
              className="text-xs font-semibold text-violet-700 hover:text-violet-800"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Loading documents...
            </div>
          ) : !data?.recentDocuments?.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 py-10 text-center">
              <p className="text-sm font-medium text-slate-600">
                No documents uploaded yet
              </p>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="mt-2 text-xs font-semibold text-violet-700 hover:underline"
              >
                Upload your first private document
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.recentDocuments.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {doc.originalName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatMimeLabel(doc.mimeType)} •{" "}
                        {formatBytes(doc.size)} •{" "}
                        {formatDateTime(doc.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewerDoc(doc)}
                    className="shrink-0 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800"
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Audit Activity */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Security Timeline
            </h2>
            <Link
              to="/audit"
              className="text-xs font-semibold text-violet-700 hover:text-violet-800"
            >
              Full ledger
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Loading audit trail...
            </div>
          ) : !data?.recentAudit?.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No security events recorded yet.
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.recentAudit.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#0B1221] px-2 py-0.5 text-[10px] font-bold tracking-wider text-violet-300">
                        {item.action}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        #{item.sequence}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-700">
                      {item.actor?.email || "User"}
                      {item.document?.originalName
                        ? ` • ${item.document.originalName}`
                        : item.rawDocumentId
                          ? " • Deleted Document"
                          : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-500">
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
