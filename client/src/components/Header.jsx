import { Menu } from "lucide-react";

export default function Header({ title, subtitle, user, onOpenMobile }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#737B89] hover:bg-[#F5F6F8] hover:text-[#171923] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h2 className="text-sm font-semibold text-[#171923] sm:text-base">
            {title}
          </h2>
          {subtitle && (
            <p className="hidden text-xs text-[#737B89] sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-medium text-[#07845E] md:inline-flex">
          <span className="h-2 w-2 rounded-full bg-[#16A36A]" />
          Private Storage &amp; SHA-256 Audit Active
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] py-1 pl-1.5 pr-3">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#07845E] text-[11px] font-semibold uppercase text-white">
            {(user?.name || "U").slice(0, 1)}
          </div>
          <span className="hidden text-xs font-medium text-[#171923] sm:inline">
            {user?.name}
          </span>
        </div>
      </div>
    </header>
  );
}
