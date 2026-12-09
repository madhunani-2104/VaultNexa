import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Shield,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { extractErrorMessage } from "../lib/api";
import { useToast } from "../context/useToast";

const TRUST_INDICATORS = [
  "AES-256 Encrypted Storage",
  "SHA-256 Audit Integrity",
  "Real-Time Access Revocation",
];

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
    <div className="flex min-h-screen bg-[#111827]">
      {/* Left Branded Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden border-r border-slate-800 bg-[#111827] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:24px_24px] opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-indigo-500/15 bg-indigo-500/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-12 h-96 w-96 rounded-full border border-indigo-500/10"
        />

        <div className="relative flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
            <Shield className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">VaultNexa</span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white">
            Your Documents. Your Control.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Secure document exchange with granular permissions, encrypted
            storage, and tamper-evident auditability.
          </p>

          <ul className="mt-8 space-y-3">
            {TRUST_INDICATORS.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 text-sm font-medium text-slate-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          VaultNexa Enterprise Security Platform
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-xs">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
              <Shield className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold text-[#0F172A]">VaultNexa</span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Welcome back
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Sign in to your private document vault
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] transition-colors focus:border-[#4F46E5] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2.5 pl-9 pr-10 text-sm text-[#0F172A] transition-colors focus:border-[#4F46E5] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#0F172A]"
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
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#EF4444]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#4F46E5] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              <span>{submitting ? "Signing in..." : "Sign In"}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#64748B]">
            Don&apos;t have an account?{" "}
            <Link
              to="/register"
              className="font-semibold text-[#4F46E5] hover:text-indigo-700"
            >
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
