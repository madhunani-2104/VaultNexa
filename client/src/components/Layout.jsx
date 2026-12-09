import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useToast } from "../context/useToast";
import Sidebar from "./Sidebar";
import Header from "./Header";
import HelpChatbot from "./HelpChatbot";

const ROUTE_META = {
  "/": {
    title: "Dashboard",
    subtitle: "Welcome to your secure document workspace.",
  },
  "/documents": {
    title: "My Documents",
    subtitle: "Access, manage, and securely share your private files.",
  },
  "/shared": {
    title: "Shared With Me",
    subtitle: "Documents securely shared with your account.",
  },
  "/audit": {
    title: "Audit Trail",
    subtitle: "Monitor every security-sensitive action in your vault.",
  },
};

export default function Layout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const meta = ROUTE_META[location.pathname] || {
    title: "Workspace",
    subtitle: "",
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.info("Signed out and session invalidated");
      navigate("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5F6F8] text-[#171923]">
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <Sidebar
            user={user}
            loggingOut={loggingOut}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-64">
            <Sidebar
              user={user}
              loggingOut={loggingOut}
              onLogout={handleLogout}
              onCloseMobile={() => setSidebarOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={meta.title}
          subtitle={meta.subtitle}
          user={user}
          onOpenMobile={() => setSidebarOpen(true)}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <HelpChatbot />
    </div>
  );
}
