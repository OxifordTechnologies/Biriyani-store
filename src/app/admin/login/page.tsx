"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ArrowRight, ShieldCheck, AlertTriangle, Eye, EyeOff } from "lucide-react";

function LoginFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setHint(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        hint?: string;
      };
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setHint(data.hint || null);
        setLoading(false);
        return;
      }
      router.replace(nextPath.startsWith("/admin") ? nextPath : "/admin");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="glass-card w-full max-w-md rounded-3xl border-gold/25 p-8 shadow-xl shadow-[#35130e18]">
      <div className="mb-6 flex flex-col items-center text-center">
        <img
          src="/assets/images/logo.webp"
          alt="Chankile Biriyani"
          className="mb-3 h-16 w-auto object-contain"
        />
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
          <ShieldCheck className="h-3.5 w-3.5" /> Admin Portal
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-ivory">
          Chankile Biriyani
        </h1>
        <p className="font-ml text-xs text-muted">ചങ്കിലെ ബിരിയാണി • Management</p>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-crimson/40 bg-[#fde8e6] p-3.5 text-xs text-ivory">
          <p className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <span>{error}</span>
          </p>
          {hint ? <p className="mt-1.5 pl-6 text-muted">{hint}</p> : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Admin Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@chankilebiriyani.local"
              className="w-full rounded-xl border border-border-warm bg-obsidian py-2.5 pl-10 pr-3.5 text-sm text-ivory placeholder:text-muted/50 focus:border-gold focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted" />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-border-warm bg-obsidian py-2.5 pl-10 pr-11 text-sm text-ivory placeholder:text-muted/50 focus:border-gold focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-2.5 top-2 rounded-lg p-1 text-muted transition hover:text-gold"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="gold-gradient mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in to dashboard"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-6 text-center text-[11px] text-muted">
        Protected area • Sessions are encrypted and audited.
      </p>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
        <LoginFormInner />
      </Suspense>
    </main>
  );
}
