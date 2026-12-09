import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileLock2,
  Users,
  Share2,
  ShieldCheck,
  UploadCloud,
  Eye,
} from "lucide-react";
import { auditApi, documentsApi, extractErrorMessage } from "../lib/api";
import { formatBytes, formatDateTime, formatMimeLabel } from "../lib/format";
import UploadModal from "../components/UploadModal";
import DocumentViewerModal from "../components/DocumentViewerModal";
import StatCard from "../components/StatCard";
import SecurityBanner from "../components/SecurityBanner";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import { ActionBadge, FileTypeIcon } from "../components/ActionBadge";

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
      description: "Private files stored in vault",
      value: data?.stats?.myDocumentsCount ?? 0,
      icon: FileLock2,
      to: "/documents",
    },
    {
      label: "Shared With Me",
      description: "Active inbound permissions",
      value: data?.stats?.sharedWithMeCount ?? 0,
      icon: Users,
      to: "/shared",
    },
    {
      label: "Active Shares Given",
      description: "Live recipient grants",
      value: data?.stats?.activeSharesCount ?? 0,
      icon: Share2,
      to: "/documents",
    },
    {
      label: "Audit Events",
      description: "Hash-chained ledger entries",
      value: data?.stats?.auditEventsCount ?? 0,
      icon: ShieldCheck,
      to: "/audit",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#171923] sm:text-2xl">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-[#737B89]">
            Welcome to your secure document workspace.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/documents"
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#171923] transition-colors hover:bg-[#F8F9FB]"
          >
            My Documents
          </Link>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#07845E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#066B4D]"
          >
            <UploadCloud className="h-4 w-4" />
            Upload File
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-[#DC4545]">
          {error}
        </div>
      )}

      <SecurityBanner chain={chain} loading={loading} />

      {/* 4 Compact Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} loading={loading} />
        ))}
      </div>

      {/* Recent Documents & Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Documents Table */}
        <section className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
            <h2 className="text-sm font-semibold text-[#171923]">
              Recent Documents
            </h2>
            <Link
              to="/documents"
              className="text-xs font-semibold text-[#07845E] hover:text-[#066B4D]"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : !data?.recentDocuments?.length ? (
            <EmptyState
              icon={FileLock2}
              title="No documents uploaded yet"
              description="Upload a private document to share it securely."
              action={
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#07845E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#066B4D]"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Upload File
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F8F9FB] font-semibold uppercase tracking-wide text-[#737B89]">
                  <tr>
                    <th className="px-5 py-3">File Name</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3">Size</th>
                    <th className="px-3 py-3">Uploaded</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentDocuments.map((doc) => (
                    <tr
                      key={doc.id}
                      className="transition-colors hover:bg-[#F8F9FB]"
                    >
                      <td className="px-5 py-3 font-medium text-[#171923]">
                        <div className="flex items-center gap-2.5">
                          <FileTypeIcon mimeType={doc.mimeType} />
                          <span className="max-w-[11rem] truncate">
                            {doc.originalName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded border border-[#E5E7EB] bg-[#F8F9FB] px-1.5 py-0.5 text-[11px] font-medium text-[#171923]">
                          {formatMimeLabel(doc.mimeType)}
                        </span>
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[#737B89]">
                        {formatBytes(doc.size)}
                      </td>
                      <td className="px-3 py-3 text-[#737B89]">
                        {formatDateTime(doc.createdAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewerDoc(doc)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171923] transition-colors hover:border-[#07845E] hover:text-[#07845E]"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Security Activity */}
        <section className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
            <h2 className="text-sm font-semibold text-[#171923]">
              Recent Security Activity
            </h2>
            <Link
              to="/audit"
              className="text-xs font-semibold text-[#07845E] hover:text-[#066B4D]"
            >
              Full ledger
            </Link>
          </div>

          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : !data?.recentAudit?.length ? (
            <EmptyState
              icon={ShieldCheck}
              title="No security events yet"
              description="Actions like login, upload, share, and revoke appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentAudit.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#F8F9FB]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <ActionBadge action={item.action} />
                      <span className="font-mono text-[11px] text-[#737B89]">
                        #{item.sequence}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#737B89]">
                      <span className="font-medium text-[#171923]">
                        {item.actor?.email || "User"}
                      </span>
                      {item.document?.originalName
                        ? ` • ${item.document.originalName}`
                        : item.rawDocumentId
                          ? " • Deleted Document"
                          : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#737B89]">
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
