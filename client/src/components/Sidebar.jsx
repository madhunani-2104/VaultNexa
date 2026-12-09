import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FolderLock,
  Users,
  ShieldCheck,
  LogOut,
  X,
  Shield,
} from "lucide-react";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/documents", label: "My Documents", icon: FolderLock },
  { to: "/shared", label: "Shared With Me", icon: Users },
  { to: "/audit", label: "Audit Trail", icon: ShieldCheck },
];

export default function Sidebar({
  user,
  loggingOut,
  onLogout,
  onCloseMobile,
}) {
  return (
    <div className="flex h-full flex-col border-r border-[#E5E7EB] bg-[#F8F9FB] text-[#171923]">
      <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#07845E] text-white">
            <Shield className="h-4 w-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-[#171923]">
            VaultNexa
          </span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-[#737B89] hover:bg-white hover:text-[#171923] lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#737B89]">
          Main Menu
        </p>
        <nav className="mt-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    isActive
                      ? "border border-[#E5E7EB] bg-white text-[#07845E] shadow-2xs"
                      : "border border-transparent text-[#737B89] hover:bg-white/70 hover:text-[#171923]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 transition-colors ${
                        isActive
                          ? "text-[#07845E]"
                          : "text-[#737B89] group-hover:text-[#171923]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E5E7EB] p-3.5">
        <div className="flex items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-white p-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold uppercase text-[#07845E]">
            {(user?.name || "U").slice(0, 2)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-[#171923]">
                {user?.name}
              </p>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#07845E]">
                {user?.role || "user"}
              </span>
            </div>
            <p className="truncate text-[11px] text-[#737B89]">{user?.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#171923] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-[#DC4545] disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {loggingOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );
}
