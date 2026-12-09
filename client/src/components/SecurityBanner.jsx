import { Link } from "react-router-dom";
import { ShieldCheck, ShieldAlert, ArrowRight } from "lucide-react";

export default function SecurityBanner({ chain, loading }) {
  if (loading) {
    return (
      <div className="h-16 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
    );
  }

  if (!chain) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3.5 ${
        chain.valid
          ? "border-emerald-200 bg-emerald-50/60 text-[#171923]"
          : "border-rose-300 bg-rose-50 text-[#171923]"
      }`}
    >
      <div className="flex items-center gap-3">
        {chain.valid ? (
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#16A36A]" />
        ) : (
          <ShieldAlert className="h-5 w-5 shrink-0 text-[#DC4545]" />
        )}
        <div>
          <p className="text-sm font-semibold">
            {chain.valid
              ? `SHA-256 Audit Chain Verified (${chain.verifiedEntries} entries)`
              : `Audit Chain Integrity Alert at Sequence #${chain.brokenAtSequence}`}
          </p>
          <p className="text-xs text-[#737B89]">
            {chain.valid
              ? "Every logged security event matches its sequential cryptographic hash link."
              : chain.reason}
          </p>
        </div>
      </div>

      <Link
        to="/audit"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#171923] transition-colors hover:border-[#07845E] hover:text-[#07845E]"
      >
        Inspect Ledger
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
