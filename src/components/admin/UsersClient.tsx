"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus, Shield, History, CheckCircle2, AlertTriangle, Eye, EyeOff } from "lucide-react";
import type { UserRole } from "@/db/schema";
import { ROLE_LABELS } from "@/lib/rbac";

interface StaffRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
}

interface AuditRow {
  id: number;
  userEmail: string | null;
  userRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}

export function UsersClient() {
  const [tab, setTab] = useState<"users" | "audit">("users");
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("staff");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/audit-logs", { cache: "no-store" }),
      ]);
      const uJson = (await uRes.json()) as { users?: StaffRow[]; error?: string };
      const lJson = (await lRes.json()) as { logs?: AuditRow[] };
      if (uRes.ok && uJson.users) setUsers(uJson.users);
      else if (uJson.error) setMsg({ type: "err", text: uJson.error });
      if (lRes.ok && lJson.logs) setLogs(lJson.logs);
    } catch {
      setMsg({ type: "err", text: "Network error loading staff accounts." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          role: newRole,
          password: newPassword,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ type: "err", text: json.error || "Failed to create account" });
      } else {
        setMsg({ type: "ok", text: "Staff account created." });
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        setNewRole("staff");
        await fetchAll();
      }
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (row: StaffRow) => {
    setMsg(null);
    const res = await fetch(`/api/admin/users/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) setMsg({ type: "err", text: json.error || "Update failed" });
    else {
      setMsg({ type: "ok", text: `${row.email} updated.` });
      await fetchAll();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            Security &amp; RBAC
          </p>
          <h1 className="font-serif text-3xl font-bold text-ivory">
            Staff Accounts &amp; Audit Logs
          </h1>
        </div>
        <div className="flex gap-1 rounded-full border border-border-warm bg-espresso p-1">
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
              tab === "users" ? "bg-gold text-white" : "text-muted hover:text-ivory"
            }`}
          >
            <Shield className="h-3.5 w-3.5" /> Staff ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
              tab === "audit" ? "bg-gold text-white" : "text-muted hover:text-ivory"
            }`}
          >
            <History className="h-3.5 w-3.5" /> Audit Logs ({logs.length})
          </button>
        </div>
      </div>

      {msg ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            msg.type === "ok"
              ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
              : "border-crimson/40 bg-[#fde8e6] text-crimson"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-gold" />
          )}
          <span>{msg.text}</span>
        </div>
      ) : null}

      {tab === "users" ? (
        <>
          <form
            onSubmit={handleCreate}
            className="glass-card grid gap-4 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              required
              placeholder="Full name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
            <input
              required
              type="email"
              placeholder="Email address"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="rounded-xl border border-border-warm bg-obsidian px-3 py-2 text-sm text-ivory"
            >
              <option value="staff">Staff</option>
              <option value="manager">Manager</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <div className="relative">
              <input
                required
                type={showNewPassword ? "text" : "password"}
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-border-warm bg-obsidian py-2 pl-3 pr-10 text-sm text-ivory"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? "Hide password" : "Show password"}
                aria-pressed={showNewPassword}
                className="absolute right-2 top-1.5 rounded-lg p-1 text-muted transition hover:text-gold"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="gold-gradient inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {creating ? "Adding..." : "Add Account"}
            </button>
          </form>

          {/* Mobile Staff Card List */}
          <div className="space-y-3 md:hidden">
            {loading ? (
              <div className="glass-card rounded-2xl p-6 text-center text-sm text-muted">
                Loading...
              </div>
            ) : (
              users.map((u) => (
                <article key={u.id} className="glass-card flex items-center justify-between gap-3 rounded-2xl p-4">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ivory">{u.name}</p>
                    <p className="truncate text-xs text-muted">{u.email}</p>
                    <div className="mt-1.5 flex gap-1.5">
                      <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-gold">
                        {ROLE_LABELS[u.role]}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.isActive ? "bg-emerald-50 text-emerald-700" : "bg-[#fde8e6] text-crimson"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleActive(u)}
                    className="shrink-0 rounded-full border border-border-warm px-3 py-1.5 text-xs font-semibold text-muted"
                  >
                    {u.isActive ? "Disable" : "Enable"}
                  </button>
                </article>
              ))
            )}
          </div>

          <div className="glass-card hidden overflow-x-auto rounded-2xl md:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border-warm text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/60">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-6 text-center text-muted">
                      Loading...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3.5 font-medium text-ivory">{u.name}</td>
                      <td className="px-5 py-3.5 text-muted">{u.email}</td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold">
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-[#fde8e6] text-crimson"
                          }`}
                        >
                          {u.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          className="rounded-full border border-border-warm px-3 py-1 text-xs font-semibold text-muted hover:border-gold/50 hover:text-ivory"
                        >
                          {u.isActive ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="glass-card overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-border-warm uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3">Time</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/60">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-muted">
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-3 text-muted">
                      {new Date(l.createdAt).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>
                    <td className="px-5 py-3 text-ivory">
                      {l.userEmail || "system"}{" "}
                      {l.userRole ? (
                        <span className="text-gold">({l.userRole})</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3 font-mono text-gold-soft">{l.action}</td>
                    <td className="px-5 py-3 text-muted">
                      {l.entityType}
                      {l.entityId ? ` #${l.entityId}` : ""}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
