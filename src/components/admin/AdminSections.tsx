"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  KeyRound,
  Lock,
  Minus,
  Pin,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Drawer, Modal } from "@/components/ui/Overlay";
import { useTheme, useToast } from "@/components/Providers";
import { ADMIN_ROLES, PERMISSION_MATRIX, can, type AdminRole } from "@/lib/rbac";
import type {
  AnnouncementDTO,
  AuditLogDTO,
  GiveawayDTO,
  PlatformSettingsDTO,
  PromoDTO,
  SupportTicketDTO,
  UserDTO,
} from "@/lib/store";

export function UsersSection({
  users,
  role,
  onRefresh,
}: {
  users: UserDTO[];
  role: AdminRole;
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<"name" | "status" | "joinedAt">("joinedAt");
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drawerUser, setDrawerUser] = useState<UserDTO | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const canEdit = can(role, "users.edit");

  const filtered = users
    .filter(
      (u) =>
        (!statusFilter || u.status === statusFilter) &&
        (!query.trim() ||
          `${u.name} ${u.username} ${u.email} ${u.id}`.toLowerCase().includes(query.toLowerCase()))
    )
    .sort((a, b) => {
      const av = sortBy === "name" ? a.name.toLowerCase() : sortBy === "status" ? a.status : a.joinedAt;
      const bv = sortBy === "name" ? b.name.toLowerCase() : sortBy === "status" ? b.status : b.joinedAt;
      return (av > bv ? 1 : av < bv ? -1 : 0) * sortDir;
    });

  function toggleSort(col: "name" | "status" | "joinedAt") {
    if (sortBy === col) setSortDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortBy(col);
      setSortDir(col === "joinedAt" ? -1 : 1);
    }
  }

  async function toggleStatus(u: UserDTO) {
    const nextStatus = u.status === "active" ? "suspended" : "active";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Update failed", "err");
      return;
    }
    pushToast(`${u.name} marked ${nextStatus}.`);
    if (drawerUser?.id === u.id) setDrawerUser(json.user);
    onRefresh();
  }

  async function handleBulk(action: "active" | "suspended" | "delete") {
    const ids = [...selected];
    if (!ids.length) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, bulkAction: action }),
    });
    if (res.ok) {
      setSelected(new Set());
      pushToast(`Bulk action (${action}) applied.`);
      onRefresh();
    } else {
      pushToast("Bulk action failed.", "err");
    }
  }

  async function saveNote() {
    if (!drawerUser) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: drawerUser.id, note: noteDraft }),
    });
    if (res.ok) {
      const json = await res.json();
      setDrawerUser(json.user);
      pushToast("Internal note saved.");
      onRefresh();
    }
  }

  async function handleDeleteUser(u: UserDTO) {
    const res = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id }),
    });
    if (res.ok) {
      pushToast(`${u.name} deleted.`);
      setDrawerUser(null);
      onRefresh();
    } else {
      pushToast("Cannot delete this account.", "err");
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        username: newUsername,
        email: newEmail,
        phone: newPhone,
        status: "active",
        note: "",
        tempPassword: newPassword,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Could not create user.", "err");
      return;
    }
    setCreateOpen(false);
    setNewName("");
    setNewUsername("");
    setNewEmail("");
    setNewPhone("");
    setNewPassword("");
    pushToast(`Created ${json.user.name}.`);
    onRefresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Users</h1>
          <p className="text-sm text-[var(--gray)]">Search, review, sort, and manage member accounts.</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
          >
            <UserPlus className="h-4 w-4" /> Add user
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, username, email or ID..."
          className="h-10 min-w-[240px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]"
        />
        <div className="flex flex-wrap gap-1.5">
          {["", "active", "unverified", "suspended"].map((st) => (
            <button
              key={st || "all"}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 rounded-full border px-3 text-xs font-bold ${
                statusFilter === st
                  ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--gray)]"
              }`}
            >
              {st ? st.charAt(0).toUpperCase() + st.slice(1) : "All"}
            </button>
          ))}
        </div>
      </div>

      {canEdit && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--tint)] px-4 py-2.5 text-xs font-bold">
          <span className="mr-auto">{selected.size} selected</span>
          <button
            type="button"
            onClick={() => handleBulk("active")}
            className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5"
          >
            Activate
          </button>
          <button
            type="button"
            onClick={() => handleBulk("suspended")}
            className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5"
          >
            Suspend
          </button>
          <button
            type="button"
            onClick={() => handleBulk("delete")}
            className="rounded-lg bg-[var(--bad-t)] px-3 py-1.5 text-white"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="rounded-lg px-2 py-1 text-[var(--gray)]"
          >
            Clear
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--light)] text-xs uppercase text-[var(--gray)]">
              <tr>
                {canEdit && <th className="w-10 px-4 py-3" />}
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort("name")} className="font-extrabold">
                    User {sortBy === "name" ? (sortDir > 0 ? "↑" : "↓") : ""}
                  </button>
                </th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort("status")} className="font-extrabold">
                    Status {sortBy === "status" ? (sortDir > 0 ? "↑" : "↓") : ""}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => toggleSort("joinedAt")} className="font-extrabold">
                    Joined {sortBy === "joinedAt" ? (sortDir > 0 ? "↑" : "↓") : ""}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-t border-[var(--border)] hover:bg-[var(--light)]/40">
                  {canEdit && (
                    <td className="px-4 py-3">
                      {u.id !== "A-1" && (
                        <input
                          type="checkbox"
                          checked={selected.has(u.id)}
                          onChange={(e) => {
                            const next = new Set(selected);
                            if (e.target.checked) next.add(u.id);
                            else next.delete(u.id);
                            setSelected(next);
                          }}
                        />
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerUser(u);
                        setNoteDraft(u.note || "");
                      }}
                      className="text-left hover:text-[var(--primary)]"
                    >
                      <div className="font-bold">{u.name}</div>
                      <div className="text-xs text-[var(--gray)]">
                        @{u.username} · {u.email}
                      </div>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-xs font-bold uppercase">{u.role}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        u.status === "active" ? "ok" : u.status === "suspended" ? "bad" : "wait"
                      }
                    >
                      {u.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--gray)]">
                    {new Date(u.joinedAt).toLocaleDateString("en-GB")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerUser(u);
                          setNoteDraft(u.note || "");
                        }}
                        aria-label={`View ${u.name}`}
                        className="rounded-lg border border-[var(--border)] p-1.5 text-xs hover:bg-[var(--light)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {canEdit && u.id !== "A-1" && (
                        <button
                          type="button"
                          onClick={() => toggleStatus(u)}
                          className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-bold hover:bg-[var(--light)]"
                        >
                          {u.status === "active" ? "Suspend" : "Activate"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Drawer
        open={Boolean(drawerUser)}
        title={drawerUser?.name || ""}
        subtitle={drawerUser ? `@${drawerUser.username} · ${drawerUser.id}` : ""}
        onClose={() => setDrawerUser(null)}
      >
        {drawerUser && (
          <div className="flex flex-col gap-5 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--light)] p-3">
                <div className="text-xs text-[var(--gray)]">Status</div>
                <div className="mt-1">
                  <Badge variant={drawerUser.status === "active" ? "ok" : "bad"}>
                    {drawerUser.status}
                  </Badge>
                </div>
              </div>
              <div className="rounded-xl bg-[var(--light)] p-3">
                <div className="text-xs text-[var(--gray)]">Role</div>
                <div className="mt-1 font-extrabold uppercase">{drawerUser.role}</div>
              </div>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
              <dt className="text-[var(--gray)]">Email</dt>
              <dd className="text-right font-semibold">{drawerUser.email}</dd>
              <dt className="text-[var(--gray)]">Phone</dt>
              <dd className="text-right font-semibold">{drawerUser.phone || "—"}</dd>
              <dt className="text-[var(--gray)]">Referral Code</dt>
              <dd className="text-right font-semibold">{drawerUser.referralCode}</dd>
              <dt className="text-[var(--gray)]">Joined</dt>
              <dd className="text-right font-semibold">
                {new Date(drawerUser.joinedAt).toLocaleDateString("en-GB")}
              </dd>
            </dl>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase text-[var(--gray)]">
                Internal Admin Note
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm"
              />
              {canEdit && (
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={saveNote}
                    className="rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-bold text-[var(--on-primary)]"
                  >
                    Save Note
                  </button>
                  {drawerUser.id !== "A-1" && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(drawerUser)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-bold text-[var(--bad-t)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Account
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={createOpen}
        title="Add member account"
        subtitle="Creates a server-validated account with a temporary password."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateUser} className="flex flex-col gap-3">
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Full name"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
          <input
            required
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="Username (letters, numbers, _)"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
          <input
            required
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Email address"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
          <input
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="Phone (+92 ...)"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
          <input
            required
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Temporary password (8+ chars)"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
          <button
            type="submit"
            className="mt-2 h-10 rounded-xl bg-[var(--primary)] text-sm font-bold text-[var(--on-primary)]"
          >
            Create User
          </button>
        </form>
      </Modal>
    </div>
  );
}

export function PromosSection({
  promos,
  users,
  onRefresh,
}: {
  promos: PromoDTO[];
  users: UserDTO[];
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"fixed" | "percent">("fixed");
  const [value, setValue] = useState(100);
  const [cap, setCap] = useState(500);
  const [limit, setLimit] = useState(100);

  const [testCode, setTestCode] = useState("");
  const [testUserId, setTestUserId] = useState(users[0]?.id ?? "");
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/promos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        title,
        type,
        value: Number(value),
        cap: type === "percent" ? Number(cap) : 0,
        audience: "all",
        limit: Number(limit),
        daysValid: 30,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Failed to create promo", "err");
      return;
    }
    setCode("");
    setTitle("");
    pushToast(`Created ${json.promo.code}.`);
    onRefresh();
  }

  async function handleTest(e: React.FormEvent) {
    e.preventDefault();
    const uid = testUserId || users[0]?.id;
    if (!testCode.trim() || !uid) return;
    const res = await fetch("/api/admin/promos/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: testCode.trim(), userId: uid }),
    });
    const json = await res.json();
    setTestResult({ ok: Boolean(json.ok), message: json.message || json.error || "Checked." });
  }

  async function togglePause(id: string) {
    const res = await fetch("/api/admin/promos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "togglePause" }),
    });
    if (res.ok) {
      pushToast("Promo status updated.");
      onRefresh();
    }
  }

  async function deletePromo(p: PromoDTO) {
    const res = await fetch("/api/admin/promos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id }),
    });
    if (res.ok) {
      pushToast(`${p.code} deleted.`);
      onRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Promo codes</h1>
        <p className="text-sm text-[var(--gray)]">Create, test, pause, and track redemption limits.</p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
        <h2 className="mb-3 text-sm font-extrabold">Test a promo code for a member</h2>
        <form onSubmit={handleTest} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
          <input
            value={testCode}
            onChange={(e) => setTestCode(e.target.value.toUpperCase())}
            placeholder="WELCOME100"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase"
          />
          <select
            value={testUserId || users[0]?.id || ""}
            onChange={(e) => setTestUserId(e.target.value)}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.status})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--light)] px-4 text-sm font-bold"
          >
            Check Eligibility
          </button>
        </form>
        {testResult && (
          <div
            className={`mt-3 rounded-xl p-3 text-xs font-bold ${
              testResult.ok
                ? "bg-[var(--ok-bg)] text-[var(--ok-t)]"
                : "bg-[var(--bad-bg)] text-[var(--bad-t)]"
            }`}
          >
            {testResult.message}
          </div>
        )}
      </section>

      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-6 sm:items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-bold">Code</label>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="OBX2026"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold">Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign label"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "fixed" | "percent")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
          >
            <option value="fixed">Fixed PKR</option>
            <option value="percent">Percent %</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">
            {type === "fixed" ? "Amount / Limit" : "% / Cap / Limit"}
          </label>
          <div className="flex gap-1">
            <input
              type="number"
              min={1}
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
            {type === "percent" && (
              <input
                type="number"
                min={1}
                value={cap}
                onChange={(e) => setCap(Number(e.target.value))}
                className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
              />
            )}
            <input
              type="number"
              min={1}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
        >
          <Plus className="h-4 w-4" /> Create
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {promos.map((p) => (
          <article
            key={p.id}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <code className="rounded-lg border border-dashed border-[var(--gray)] bg-[var(--light)] px-2.5 py-1 text-sm font-extrabold">
                  {p.code}
                </code>
                <button
                  type="button"
                  aria-label={`Copy ${p.code}`}
                  onClick={() => {
                    navigator.clipboard?.writeText(p.code).catch(() => {});
                    pushToast(`${p.code} copied.`);
                  }}
                  className="rounded-lg border border-[var(--border)] p-1.5 text-xs text-[var(--gray)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <Badge variant={p.paused ? "neu" : "ok"}>{p.paused ? "Paused" : "Active"}</Badge>
            </div>
            <div className="font-bold">{p.title}</div>
            <div className="text-xs text-[var(--gray)]">
              {p.type === "fixed" ? `PKR ${p.value}` : `${p.value}% (cap PKR ${p.cap})`} · {p.used} /{" "}
              {p.limit} used
            </div>
            <div className="mt-auto flex gap-2">
              <button
                type="button"
                onClick={() => togglePause(p.id)}
                className="h-9 flex-1 rounded-xl border border-[var(--border)] text-xs font-bold hover:bg-[var(--light)]"
              >
                {p.paused ? "Resume" : "Pause"}
              </button>
              <button
                type="button"
                onClick={() => deletePromo(p)}
                aria-label={`Delete ${p.code}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--bad-t)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function GiveawaysSection({
  giveaways,
  onRefresh,
}: {
  giveaways: GiveawayDTO[];
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [title, setTitle] = useState("");
  const [prize, setPrize] = useState("");
  const [winnersCount, setWinnersCount] = useState(1);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/giveaways", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        prize,
        winnersCount: Number(winnersCount),
        daysOpen: 14,
        draft: false,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Failed", "err");
      return;
    }
    setTitle("");
    setPrize("");
    pushToast("Free giveaway created.");
    onRefresh();
  }

  async function handleAction(id: string, action: "draw" | "open" | "close") {
    const res = await fetch("/api/admin/giveaways", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Action failed", "err");
      return;
    }
    pushToast(
      action === "draw"
        ? `Winner selected: ${json.giveaway.winnerNames.join(", ")}`
        : `Giveaway updated (${action}).`
    );
    onRefresh();
  }

  async function handleDelete(id: string) {
    const res = await fetch("/api/admin/giveaways", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      pushToast("Giveaway deleted.");
      onRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Giveaways</h1>
        <p className="text-sm text-[var(--gray)]">Free-to-enter draws using cryptographic random selection.</p>
      </div>

      <div className="rounded-xl bg-[var(--info-bg)] p-3.5 text-sm">
        <b>Entries are always free.</b> Giveaways never require deposits or purchases, and winners
        are drawn server-side with <code>crypto.randomInt</code>.
      </div>

      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-4 sm:items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-bold">Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Seasonal draw"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Prize</label>
          <input
            required
            value={prize}
            onChange={(e) => setPrize(e.target.value)}
            placeholder="Wireless earbuds"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Winners</label>
          <input
            type="number"
            min={1}
            max={20}
            value={winnersCount}
            onChange={(e) => setWinnersCount(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
        >
          <Plus className="h-4 w-4" /> New Free Giveaway
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {giveaways.map((g) => (
          <article
            key={g.id}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold">{g.title}</h3>
                <p className="text-xs text-[var(--gray)]">{g.prize}</p>
              </div>
              <Badge variant={g.drawnAt ? "ok" : g.draft ? "neu" : "info"}>
                {g.drawnAt ? "Drawn" : g.draft ? "Draft" : "Open"}
              </Badge>
            </div>
            <div className="text-xs text-[var(--gray)]">
              Entries: <b>{g.entriesCount}</b> · Winners needed: <b>{g.winnersCount}</b>
            </div>
            {g.drawnAt ? (
              <div className="rounded-xl bg-[var(--ok-bg)] p-3 text-xs font-bold text-[var(--ok-t)]">
                Winners: {g.winnerNames.join(", ")}
              </div>
            ) : (
              <div className="mt-auto flex flex-wrap gap-2">
                {g.draft && (
                  <button
                    type="button"
                    onClick={() => handleAction(g.id, "open")}
                    className="h-9 rounded-xl border border-[var(--border)] px-3 text-xs font-bold"
                  >
                    Open Entries
                  </button>
                )}
                <button
                  type="button"
                  disabled={g.entriesCount < g.winnersCount}
                  onClick={() => handleAction(g.id, "draw")}
                  className="h-9 flex-1 rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-[var(--on-primary)] disabled:opacity-45"
                >
                  Draw Random Winner(s)
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(g.id)}
                  aria-label={`Delete ${g.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--bad-t)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export function AnnouncementsSection({
  announcements,
  onRefresh,
}: {
  announcements: AnnouncementDTO[];
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<AnnouncementDTO["type"]>("info");
  const [pinned, setPinned] = useState(false);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, type, audience: "all", pinned, published: true }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Failed", "err");
      return;
    }
    setTitle("");
    setBody("");
    setPinned(false);
    pushToast("Announcement published.");
    onRefresh();
  }

  async function runAction(id: string, action: "togglePublish" | "togglePin") {
    const res = await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) {
      pushToast("Announcement updated.");
      onRefresh();
    }
  }

  async function deleteAnn(id: string) {
    const res = await fetch("/api/admin/announcements", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      pushToast("Announcement deleted.");
      onRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Announcements</h1>
        <p className="text-sm text-[var(--gray)]">Publish and pin notices shown on member dashboards.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form
          onSubmit={handlePublish}
          className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
        >
          <h2 className="text-base font-extrabold">Compose Announcement</h2>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notice title"
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
          <textarea
            required
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Short message shown on member dashboard..."
            className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AnnouncementDTO["type"])}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            >
              <option value="info">Information</option>
              <option value="maintenance">Maintenance</option>
              <option value="promo">Promotion</option>
              <option value="security">Security</option>
            </select>
            <label className="flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              Pin to top
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
          >
            <Send className="h-4 w-4" /> Publish
          </button>
        </form>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <h2 className="text-base font-extrabold">Live Member Preview</h2>
          <div className="mt-3 rounded-xl border border-[var(--border)] border-l-4 border-l-[var(--primary)] bg-[var(--light)] p-4">
            <div className="font-extrabold">{title || "Your title appears here"}</div>
            <p className="mt-1 text-sm text-[var(--gray)]">
              {body || "Write a short message for members."}
            </p>
            <div className="mt-2 text-xs font-semibold text-[var(--gray)]">
              Type: {type} {pinned ? "· Pinned" : ""}
            </div>
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-3">
        {announcements.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold">{a.title}</span>
                {a.pinned && <Badge variant="info">Pinned</Badge>}
                <Badge variant={a.published ? "ok" : "neu"}>{a.published ? "Live" : "Hidden"}</Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--gray)]">{a.body}</p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => runAction(a.id, "togglePin")}
                aria-label="Toggle pin"
                className="rounded-lg border border-[var(--border)] p-1.5 text-xs hover:bg-[var(--light)]"
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => runAction(a.id, "togglePublish")}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-bold hover:bg-[var(--light)]"
              >
                {a.published ? "Hide" : "Publish"}
              </button>
              <button
                type="button"
                onClick={() => deleteAnn(a.id)}
                aria-label="Delete announcement"
                className="rounded-lg border border-[var(--border)] p-1.5 text-xs text-[var(--bad-t)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CANNED_REPLIES = [
  "Thanks for reaching out. We are checking this now and will update you shortly.",
  "Please note Parrot Lab and Team Network are informational previews only.",
  "We have resolved this on our side. Let us know if you need anything else.",
];

export function SupportSection({
  tickets,
  onRefresh,
}: {
  tickets: SupportTicketDTO[];
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [selectedId, setSelectedId] = useState<string>(tickets[0]?.id ?? "");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [reply, setReply] = useState("");

  const visibleTickets = tickets.filter((t) => !statusFilter || t.status === statusFilter);
  const current = visibleTickets.find((t) => t.id === selectedId) ?? visibleTickets[0];

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!current || !reply.trim()) return;
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, text: reply.trim(), status: "pending" }),
    });
    if (res.ok) {
      setReply("");
      pushToast("Reply sent.");
      onRefresh();
    }
  }

  async function setStatus(id: string, status: SupportTicketDTO["status"]) {
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, text: "", status }),
    });
    if (res.ok) {
      pushToast(`Ticket marked ${status}.`);
      onRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Support tickets</h1>
          <p className="text-sm text-[var(--gray)]">Answer member inquiries and manage ticket status.</p>
        </div>
        <div className="flex gap-1.5">
          {["", "open", "pending", "resolved"].map((st) => (
            <button
              key={st || "all"}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 rounded-full border px-3 text-xs font-bold ${
                statusFilter === st
                  ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--gray)]"
              }`}
            >
              {st || "All"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2">
          {visibleTickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`rounded-xl p-3 text-left transition ${
                current?.id === t.id ? "bg-[var(--tint)]" : "hover:bg-[var(--light)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{t.subject}</span>
                <Badge variant={t.status === "resolved" ? "ok" : t.status === "open" ? "info" : "wait"}>
                  {t.status}
                </Badge>
              </div>
              <div className="mt-1 text-xs text-[var(--gray)]">
                {t.userName} · {t.id}
              </div>
            </button>
          ))}
        </div>

        {current ? (
          <div className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] p-4">
              <div>
                <h2 className="font-extrabold">{current.subject}</h2>
                <div className="text-xs text-[var(--gray)]">
                  {current.id} · {current.userName} (@{current.userHandle})
                </div>
              </div>
              <select
                value={current.status}
                onChange={(e) => setStatus(current.id, e.target.value as SupportTicketDTO["status"])}
                className="h-9 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold"
              >
                <option value="open">Open</option>
                <option value="pending">Waiting on user</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-4">
              {current.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.from === "a"
                      ? "self-end bg-[var(--primary)] text-[var(--on-primary)]"
                      : "self-start border border-[var(--border)] bg-[var(--light)]"
                  }`}
                >
                  <div>{m.text}</div>
                  <div className="mt-1 text-[10px] opacity-75">
                    {m.from === "a" ? m.by || "Admin" : current.userName}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendReply} className="flex flex-col gap-2.5 border-t border-[var(--border)] p-4">
              <div className="flex flex-wrap gap-1.5">
                {CANNED_REPLIES.map((txt, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setReply(txt)}
                    className="rounded-full border border-[var(--border)] bg-[var(--light)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--primary)]"
                  >
                    Quick reply {i + 1}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply..."
                  className="h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                />
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
                >
                  Send
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center text-sm text-[var(--gray)]">
            No tickets match this filter.
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsSection({
  settings,
  team,
  actorRole,
  onRefresh,
}: {
  settings: PlatformSettingsDTO;
  team: UserDTO[];
  actorRole: AdminRole;
  onRefresh: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<"general" | "limits" | "security" | "team" | "data">("general");

  const [siteName, setSiteName] = useState(settings.siteName);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportHours, setSupportHours] = useState(settings.supportHours);
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [allowRegistration, setAllowRegistration] = useState(settings.allowRegistration);

  const [minDep, setMinDep] = useState(settings.minDepositPkr);
  const [maxDep, setMaxDep] = useState(settings.maxDepositPkr);
  const [minWd, setMinWd] = useState(settings.minWithdrawPkr);
  const [depFee, setDepFee] = useState(settings.depositFeePct);

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpEnabled, setTotpEnabled] = useState(false);

  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<"finance" | "support">("support");
  const [invPw, setInvPw] = useState("");

  async function savePatch(patch: Partial<PlatformSettingsDTO>, msg: string) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      pushToast(msg);
      onRefresh();
    } else {
      pushToast("Failed to save settings.", "err");
    }
  }

  async function handlePwChange(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Password update failed.", "err");
      return;
    }
    setCurPw("");
    setNewPw("");
    pushToast("Password updated securely.");
  }

  async function beginTotpSetup() {
    const res = await fetch("/api/admin/2fa", { method: "POST" });
    const json = await res.json();
    if (res.ok) setTotpSetup(json);
  }

  async function confirmTotp(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/2fa", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: totpCode }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Invalid code.", "err");
      return;
    }
    setTotpEnabled(true);
    setTotpSetup(null);
    setTotpCode("");
    pushToast("TOTP 2FA enabled on your account.");
  }

  async function handleInviteAdmin(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: invName, email: invEmail, role: invRole, tempPassword: invPw }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Failed to invite admin.", "err");
      return;
    }
    setInvName("");
    setInvEmail("");
    setInvPw("");
    pushToast(`Invited ${json.admin.email}.`);
    onRefresh();
  }

  async function exportPlatformJson() {
    const res = await fetch("/api/admin/settings?export=json");
    if (!res.ok) return;
    const data = await res.json();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "obsidrax-platform-export.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    pushToast("Platform JSON exported.");
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--gray)]">Platform configuration, security, 2FA, and team RBAC.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["general", "General"],
            ["limits", "Limits & fees"],
            ["security", "Security & 2FA"],
            ["team", "Team & roles"],
            ["data", "Appearance & export"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`h-9 rounded-xl border px-3.5 text-xs font-bold ${
              tab === k
                ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary)]"
                : "border-[var(--border)] bg-[var(--card)] text-[var(--gray)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            savePatch(
              { siteName, supportEmail, supportHours, maintenanceMode, allowRegistration },
              "General settings saved."
            );
          }}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-bold">Site name</label>
            <input
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Support email</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">Support hours</label>
            <input
              value={supportHours}
              onChange={(e) => setSupportHours(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <label className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-sm font-semibold">
            <span>Maintenance mode</span>
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-sm font-semibold">
            <span>Allow new member sign-ups</span>
            <input
              type="checkbox"
              checked={allowRegistration}
              onChange={(e) => setAllowRegistration(e.target.checked)}
            />
          </label>
          <div>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              Save General Settings
            </button>
          </div>
        </form>
      )}

      {tab === "limits" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            savePatch(
              {
                minDepositPkr: Number(minDep),
                maxDepositPkr: Number(maxDep),
                minWithdrawPkr: Number(minWd),
                depositFeePct: Number(depFee),
              },
              "Reference limits saved."
            );
          }}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-bold">Minimum deposit (PKR)</label>
            <input
              type="number"
              value={minDep}
              onChange={(e) => setMinDep(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Maximum deposit (PKR)</label>
            <input
              type="number"
              value={maxDep}
              onChange={(e) => setMaxDep(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Minimum withdrawal (PKR)</label>
            <input
              type="number"
              value={minWd}
              onChange={(e) => setMinWd(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Deposit fee (%)</label>
            <input
              type="number"
              step="0.1"
              value={depFee}
              onChange={(e) => setDepFee(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              Save Limits
            </button>
          </div>
        </form>
      )}

      {tab === "security" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form
            onSubmit={handlePwChange}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <KeyRound className="h-4 w-4 text-[var(--primary)]" /> Change Password
            </h2>
            <input
              required
              type="password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              placeholder="Current password"
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
            <input
              required
              type="password"
              minLength={8}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="New password (8+ chars)"
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              Update Password
            </button>
          </form>

          <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <ShieldCheck className="h-4 w-4 text-[var(--primary)]" /> RFC 6238 TOTP Two-Factor Auth
            </h2>
            <p className="text-xs text-[var(--gray)]">
              Protect your admin account with any standard authenticator app (Google Authenticator,
              1Password, Authy).
            </p>
            {totpEnabled ? (
              <Badge variant="ok">TOTP 2FA Enabled</Badge>
            ) : totpSetup ? (
              <form onSubmit={confirmTotp} className="flex flex-col gap-3">
                <div className="rounded-xl bg-[var(--light)] p-3 text-xs">
                  <div className="font-bold">Secret Key (Base32):</div>
                  <code className="mt-1 block break-all font-extrabold">{totpSetup.secret}</code>
                </div>
                <input
                  required
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 6-digit code from app"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                />
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
                >
                  Verify &amp; Enable 2FA
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={beginTotpSetup}
                className="h-10 self-start rounded-xl border border-[var(--border)] bg-[var(--light)] px-4 text-sm font-bold"
              >
                Set up TOTP 2FA
              </button>
            )}
          </section>
        </div>
      )}

      {tab === "team" && (
        <div className="flex flex-col gap-5">
          {actorRole === "owner" && (
            <form
              onSubmit={handleInviteAdmin}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-5 sm:items-end"
            >
              <input
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Admin name"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              />
              <input
                required
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="Email"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              />
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as "finance" | "support")}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              >
                <option value="support">Support</option>
                <option value="finance">Finance</option>
              </select>
              <input
                required
                type="password"
                minLength={10}
                value={invPw}
                onChange={(e) => setInvPw(e.target.value)}
                placeholder="Temp password (10+)"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
              />
              <button
                type="submit"
                className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
              >
                Invite Admin
              </button>
            </form>
          )}

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <h2 className="text-base font-extrabold">Admin Team ({team.length})</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-[var(--gray)]">
                  <tr className="border-b border-[var(--border)]">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2">Role</th>
                  </tr>
                </thead>
                <tbody>
                  {team.map((m) => (
                    <tr key={m.id} className="border-b border-[var(--border)] last:border-b-0">
                      <td className="py-2.5 pr-4 font-bold">{m.name}</td>
                      <td className="py-2.5 pr-4 text-[var(--gray)]">{m.email}</td>
                      <td className="py-2.5">
                        <Badge variant="info">{m.role}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <h2 className="text-base font-extrabold">Server-Enforced RBAC Matrix</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-[var(--gray)]">
                  <tr className="border-b border-[var(--border)]">
                    <th className="py-2 pr-4">Capability</th>
                    {(Object.keys(ADMIN_ROLES) as AdminRole[]).map((r) => (
                      <th key={r} className="py-2 text-center">
                        {ADMIN_ROLES[r].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_MATRIX.map((row) => (
                    <tr key={row.perm} className="border-b border-[var(--border)] last:border-b-0">
                      <td className="py-2 pr-4">{row.label}</td>
                      {(Object.keys(ADMIN_ROLES) as AdminRole[]).map((r) => (
                        <td key={r} className="py-2 text-center">
                          {can(r, row.perm) ? (
                            <Check className="mx-auto h-4 w-4 text-[var(--ok-t)]" />
                          ) : (
                            <Minus className="mx-auto h-4 w-4 text-[var(--gray)] opacity-45" />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "data" && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div>
            <h2 className="text-base font-extrabold">Appearance &amp; Platform Data Export</h2>
            <p className="text-xs text-[var(--gray)]">
              Current theme: <b>{theme}</b>. Export non-sensitive operational state as JSON.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="h-10 rounded-xl border border-[var(--border)] px-4 text-sm font-bold"
            >
              Toggle Theme
            </button>
            <button
              type="button"
              onClick={exportPlatformJson}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              <Download className="h-4 w-4" /> Export JSON
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export function AuditSection({ logs }: { logs: AuditLogDTO[] }) {
  const [filter, setFilter] = useState("");
  const rows = logs.filter(
    (l) =>
      !filter.trim() ||
      `${l.actorName} ${l.action} ${l.target} ${l.detail}`.toLowerCase().includes(filter.toLowerCase())
  );

  function exportCsv() {
    const csv = [
      ["Time", "Actor", "Role", "Action", "Target", "Detail"],
      ...rows.map((r) => [r.createdAt, r.actorName, r.actorRole, r.action, r.target, r.detail]),
    ]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "obsidrax-audit-log.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Audit log</h1>
        <p className="text-sm text-[var(--gray)]">Immutable operational trail across admin &amp; auth events.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search audit log..."
          className="h-10 min-w-[240px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
        />
        <button
          type="button"
          onClick={exportCsv}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-bold hover:bg-[var(--light)]"
        >
          Export CSV
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--light)] text-xs uppercase text-[var(--gray)]">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="border-t border-[var(--border)]">
                  <td className="px-4 py-2.5 text-xs text-[var(--gray)]">
                    {new Date(l.createdAt).toLocaleString("en-GB")}
                  </td>
                  <td className="px-4 py-2.5 font-bold">{l.actorName}</td>
                  <td className="px-4 py-2.5">{l.action}</td>
                  <td className="px-4 py-2.5 text-xs text-[var(--gray)]">{l.target || "—"}</td>
                  <td className="px-4 py-2.5 text-xs text-[var(--gray)]">{l.detail || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function GatedTransactionsSection() {
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--wait-bg)] text-[var(--wait-t)]">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold">Transactions &amp; Payouts (Phase 5 Gated)</h1>
          <p className="text-xs text-[var(--gray)]">
            Deposit approval, withdrawal settlement, and automated daily ROI / MLM payouts are disabled
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-[var(--gray)]">
        Per the OBSIDRAX compliance &amp; security baseline, real-money ledger mutations remain locked
        until the underlying business model and regulatory approvals are finalized. All non-financial
        admin workflows above run against server-side APIs with Zod validation, RBAC, and audit
        logging.
      </p>
    </section>
  );
}
