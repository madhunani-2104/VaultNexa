import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Shield,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { extractErrorMessage } from "../lib/api";
import { useToast } from "../context/useToast";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await register({ name, email, password });
      toast.success("Account created — welcome to VaultNexa");
      navigate("/");
    } catch (err) {
      setError(extractErrorMessage(err, "Registration failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#11111D] p-4 sm:p-6">
      {/* Subtle particle-wave & curved lines background */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M-80 620 C 260 480, 560 760, 940 540 C 1180 400, 1340 460, 1520 340"
          stroke="#07845E"
          strokeWidth="1.5"
        />
        <path
          d="M-80 690 C 300 540, 620 820, 990 610 C 1220 480, 1360 520, 1520 420"
          stroke="#475569"
          strokeWidth="1"
        />
        <path
          d="M-80 240 C 220 340, 540 120, 920 260 C 1180 350, 1340 210, 1520 260"
          stroke="#334155"
          strokeWidth="1"
        />
      </svg>

      {/* Centered White Container */}
      <div className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-2xl bg-white p-2.5 shadow-2xl lg:grid-cols-12">
        {/* Left Navy Panel */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-xl bg-[#11111D] p-8 text-white lg:col-span-5">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute bottom-16 right-0 h-56 w-full opacity-35"
            viewBox="0 0 400 200"
            fill="none"
          >
            <path
              d="M0 150 Q 100 80 200 130 T 400 90"
              stroke="#07845E"
              strokeWidth="1.5"
            />
            <path
              d="M0 175 Q 120 110 230 150 T 400 115"
              stroke="#475569"
              strokeWidth="1"
            />
          </svg>

          <div className="relative">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#07845E] text-white">
                <Shield className="h-5 w-5" />
              </div>
              <span className="text-base font-bold tracking-tight">
                VaultNexa
              </span>
            </div>

            <h1 className="mt-10 text-3xl font-bold leading-snug tracking-tight">
              Create Your Secure Vault
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Start sharing documents with complete control.
            </p>
          </div>

          <div className="relative mt-10 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#07845E]/20 text-[#16A36A]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Platform 100% Secure
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                  Your files are protected with encrypted storage.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right White Form Panel */}
        <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:col-span-7">
          <div className="mx-auto w-full max-w-sm">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight text-[#171923]">
                Create Account
              </h2>
              <p className="mt-1.5 text-xs text-[#737B89]">
                Set up your private document workspace.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#171923]">
                  Full Name
                </label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737B89]" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3.5 text-sm text-[#171923] transition-colors focus:border-[#07845E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171923]">
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737B89]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3.5 text-sm text-[#171923] transition-colors focus:border-[#07845E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171923]">
                  Password
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737B89]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, letters & numbers"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-10 text-sm text-[#171923] transition-colors focus:border-[#07845E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2 text-[#737B89] hover:text-[#171923]"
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

              <div>
                <label className="block text-xs font-semibold text-[#171923]">
                  Confirm Password
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737B89]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3.5 text-sm text-[#171923] transition-colors focus:border-[#07845E] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-[#DC4545]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#11111D] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#07845E] disabled:opacity-50"
              >
                {submitting ? "Creating account..." : "Register"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#737B89]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#07845E] hover:text-[#066B4D]"
              >
                Sign In
              </Link>
            </p>
          </div>

          <p className="mt-6 text-center text-[11px] text-[#737B89]">
            &copy; {new Date().getFullYear()} VaultNexa. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
