import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { extractErrorMessage } from "../lib/api";
import { useToast } from "../context/useToast";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await login({ email, password });
      toast.success("Welcome back to VaultNexa");
      navigate("/");
    } catch (err) {
      setError(extractErrorMessage(err, "Sign in failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0A1628]">
      <div className="hidden w-1/2 flex-col justify-between border-r border-slate-800 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600">
            <Lock className="h-4 w-4" />
          </div>
          <span className="text-lg font-bold tracking-tight">VaultNexa</span>
        </div>

        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
            Private Document Exchange
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-snug tracking-tight">
            Controlled file sharing with verifiable auditability.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Every view and download is authorized on the server in real time,
            streamed from private storage without public links, and recorded in
            a SHA-256 hash-chained audit ledger.
          </p>
        </div>

        <p className="text-xs text-slate-500">
          VaultNexa • Secure Document Sharing
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A1628] text-white">
              <Lock className="h-4 w-4 text-violet-400" />
            </div>
            <span className="text-lg font-bold text-slate-900">VaultNexa</span>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">
            Access your private document vault
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0B1221] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-700 disabled:opacity-50"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to VaultNexa?{" "}
            <Link
              to="/register"
              className="font-semibold text-violet-700 hover:text-violet-800"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
