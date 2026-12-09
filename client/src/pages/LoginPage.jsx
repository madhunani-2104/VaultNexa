import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, ShieldCheck, Eye, EyeOff } from "lucide-react";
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
      toast.success("Welcome back to TrustVault");
      navigate("/");
    } catch (err) {
      setError(extractErrorMessage(err, "Sign in failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0B1221]">
      <div className="hidden w-1/2 flex-col justify-between p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
            <Lock className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">TrustVault</span>
        </div>

        <div className="max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/40 bg-violet-600/15 px-3 py-1 text-xs font-semibold text-violet-300">
            <ShieldCheck className="h-4 w-4" />
            Zero-Trust Document Exchange
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight">
            Share sensitive documents without losing control.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Every view and download is authorized on the server in real time,
            streamed from private storage without public links, and recorded in
            a SHA-256 hash-chained audit ledger.
          </p>
        </div>

        <p className="text-xs text-slate-500">
          TrustVault • Secure Document Sharing Platform
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1221] text-white">
              <Lock className="h-4 w-4 text-violet-400" />
            </div>
            <span className="text-lg font-bold text-slate-900">TrustVault</span>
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
            New to TrustVault?{" "}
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
