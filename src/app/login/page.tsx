"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IconSmartphone } from "@/components/ui/Icons";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    setLoading(false);
    if (res.ok) {
      router.push("/admin");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Invalid username or password.");
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-sm mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <img
            src="/app-logo.png"
            alt="Attendance Operations"
            className="w-10 h-10 rounded-md border border-line bg-ink object-cover"
          />
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink leading-tight">
              Attendance Admin
            </h1>
            <p className="text-xs text-ink-muted">
              Workforce attendance and deductions
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="panel space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Sign in</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Enter your department administrator credentials.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-username" className="field-label">
              Username
            </label>
            <input
              id="login-username"
              className="input w-full"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="field-label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="input w-full"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-ink-muted px-1">
          <span>Checking in for a shift?</span>
          <Link
            href="/check-in"
            className="inline-flex items-center gap-1.5 font-medium text-brand hover:text-brand-hover hover:underline"
          >
            <IconSmartphone size={14} />
            <span>Open employee check-in</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
