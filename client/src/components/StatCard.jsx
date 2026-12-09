import { Link } from "react-router-dom";

export default function StatCard({ label, description, value, icon: Icon, to, loading }) {
  const content = (
    <div className="group rounded-xl border border-[#E5E7EB] bg-white p-5 transition-all hover:border-[#07845E]/40 hover:shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-[#737B89]">
          {label}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#07845E] transition-colors group-hover:bg-[#07845E] group-hover:text-white">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      {loading ? (
        <div className="mt-3 h-8 w-16 animate-pulse rounded bg-slate-100" />
      ) : (
        <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-[#171923]">
          {value}
        </p>
      )}
      {description && (
        <p className="mt-1 text-xs text-[#737B89]">{description}</p>
      )}
    </div>
  );

  if (to) {
    return <Link to={to}>{content}</Link>;
  }
  return content;
}
