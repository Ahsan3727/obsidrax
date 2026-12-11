"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  KeyRound,
  Lock,
  Minus,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Drawer, Modal } from "@/components/ui/Overlay";
import { launchConfetti } from "@/components/ui/confetti";
import { useTheme, useToast } from "@/components/Providers";
import { ADMIN_ROLES, PERMISSION_MATRIX, can, type AdminRole } from "@/lib/rbac";
import {
  BANK_OPTIONS,
  DEFAULT_WHATSAPP_SUBTITLE,
  DEFAULT_WHATSAPP_TITLE,
  formatPkr,
  normalizeWhatsappCommunityUrl,
  type DepositAccountConfig,
} from "@/lib/reference";
import { WhatsappCommunityCard } from "@/components/shared/WhatsappCommunityCard";
import type {
  AnnouncementDTO,
  AuditLogDTO,
  DepositDTO,
  GiveawayDTO,
  LedgerEntryDTO,
  PlatformSettingsDTO,
  PromoDTO,
  PromoRedemptionDTO,
  SupportTicketDTO,
  UserDTO,
  WalletDTO,
  WithdrawalDTO,
} from "@/lib/store";

export function UsersSection({
  users,
  wallets = {},
  role,
  onRefresh,
}: {
  users: UserDTO[];
  wallets?: Record<string, WalletDTO>;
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
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjLoading, setAdjLoading] = useState(false);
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
    <div className="animate-dash-in flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Users</h1>
          <p className="text-sm text-[var(--gray)]">Search, review, sort, and manage member accounts.</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] shadow-xs transition hover:-translate-y-0.5 hover:bg-[var(--primary-2)]"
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
          className="h-10 min-w-[240px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none transition focus:border-[var(--primary)]"
        />
        <div className="flex flex-wrap gap-1.5">
          {["", "active", "unverified", "suspended"].map((st) => (
            <button
              key={st || "all"}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 rounded-full border px-3 text-xs font-bold transition ${
                statusFilter === st
                  ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary)] shadow-xs"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--gray)] hover:border-[var(--primary)]/50"
              }`}
            >
              {st ? st.charAt(0).toUpperCase() + st.slice(1) : "All"}
            </button>
          ))}
        </div>
      </div>

      {canEdit && selected.size > 0 && (
        <div className="animate-dash-in flex flex-wrap items-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--tint)] px-4 py-2.5 text-xs font-bold">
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

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xs">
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
                <th className="px-4 py-3">Wallet</th>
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
                        setAdjAmount("");
                        setAdjReason("");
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
                  <td className="px-4 py-3 text-xs font-extrabold tabular-nums">
                    {formatPkr(wallets[u.id]?.balancePaisa ?? 0)}
                  </td>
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
              <dt className="text-[var(--gray)]">Available Balance</dt>
              <dd className="text-right font-extrabold tabular-nums">
                {formatPkr(wallets[drawerUser.id]?.balancePaisa ?? 0)}
              </dd>
              <dt className="text-[var(--gray)]">Held (Pending WD)</dt>
              <dd className="text-right font-semibold tabular-nums">
                {formatPkr(wallets[drawerUser.id]?.heldPaisa ?? 0)}
              </dd>
              <dt className="text-[var(--gray)]">Joined</dt>
              <dd className="text-right font-semibold">
                {new Date(drawerUser.joinedAt).toLocaleDateString("en-GB")}
              </dd>
            </dl>

            {role === "owner" && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--light)] p-3.5">
                <div className="mb-2 text-xs font-extrabold uppercase text-[var(--gray)]">
                  Owner Audited Wallet Adjustment
                </div>
                <div className="flex flex-col gap-2">
                  <input
                    type="number"
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(e.target.value)}
                    placeholder="Amount in PKR (+ credit or - debit)"
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs"
                  />
                  <input
                    value={adjReason}
                    onChange={(e) => setAdjReason(e.target.value)}
                    placeholder="Mandatory audit reason (4+ chars)"
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={adjLoading}
                    onClick={async () => {
                      const amt = Number(adjAmount);
                      if (!amt || adjReason.trim().length < 4) {
                        pushToast("Enter non-zero PKR amount and 4+ char reason.", "err");
                        return;
                      }
                      setAdjLoading(true);
                      try {
                        const res = await fetch("/api/admin/transactions", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            userId: drawerUser.id,
                            amountPkrSigned: amt,
                            reason: adjReason.trim(),
                          }),
                        });
                        const json = await res.json();
                        if (!res.ok) {
                          pushToast(json.error || "Adjustment failed", "err");
                          return;
                        }
                        pushToast("Wallet adjusted & logged in audit trail.");
                        setAdjAmount("");
                        setAdjReason("");
                        onRefresh();
                      } finally {
                        setAdjLoading(false);
                      }
                    }}
                    className="h-9 rounded-lg bg-[var(--primary)] text-xs font-bold text-[var(--on-primary)]"
                  >
                    {adjLoading ? "Applying..." : "Apply Audited Adjustment"}
                  </button>
                </div>
              </div>
            )}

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
  redemptions = [],
  users,
  onRefresh,
}: {
  promos: PromoDTO[];
  redemptions?: PromoRedemptionDTO[];
  users: UserDTO[];
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"fixed" | "percent">("fixed");
  const [value, setValue] = useState(100);
  const [cap, setCap] = useState(500);
  const [minDepositPkr, setMinDepositPkr] = useState(0);
  const [audience, setAudience] = useState<"all" | "new" | "depositors">("all");
  const [perUser, setPerUser] = useState(1);
  const [limit, setLimit] = useState(100);
  const [daysValid, setDaysValid] = useState(30);

  const [editPromo, setEditPromo] = useState<PromoDTO | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editType, setEditType] = useState<"fixed" | "percent">("fixed");
  const [editValue, setEditValue] = useState(100);
  const [editCap, setEditCap] = useState(500);
  const [editMinDep, setEditMinDep] = useState(0);
  const [editAudience, setEditAudience] = useState<"all" | "new" | "depositors">("all");
  const [editPerUser, setEditPerUser] = useState(1);
  const [editLimit, setEditLimit] = useState(100);

  const [testCode, setTestCode] = useState("");
  const [testUserId, setTestUserId] = useState(users[0]?.id ?? "");
  const [testDepositPkr, setTestDepositPkr] = useState(1000);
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
        minDepositPkr: Number(minDepositPkr) || 0,
        audience,
        perUser: Number(perUser) || 1,
        limit: Number(limit),
        daysValid: Number(daysValid) || 30,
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

  function openEditModal(p: PromoDTO) {
    setEditPromo(p);
    setEditTitle(p.title);
    setEditType(p.type);
    setEditValue(p.value);
    setEditCap(p.cap);
    setEditMinDep(p.minDepositPkr ?? 0);
    setEditAudience(p.audience);
    setEditPerUser(p.perUser);
    setEditLimit(p.limit);
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editPromo) return;
    const res = await fetch("/api/admin/promos", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editPromo.id,
        title: editTitle,
        type: editType,
        value: Number(editValue),
        cap: editType === "percent" ? Number(editCap) : 0,
        minDepositPkr: Number(editMinDep) || 0,
        audience: editAudience,
        perUser: Number(editPerUser) || 1,
        limit: Number(editLimit),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Failed to update promo", "err");
      return;
    }
    pushToast(`Updated ${json.promo.code}.`);
    setEditPromo(null);
    onRefresh();
  }

  async function handleTest(e: React.FormEvent) {
    e.preventDefault();
    const uid = testUserId || users[0]?.id;
    if (!testCode.trim() || !uid) return;
    const res = await fetch("/api/admin/promos/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: testCode.trim(),
        userId: uid,
        depositAmountPkr: Number(testDepositPkr) > 0 ? Number(testDepositPkr) : undefined,
      }),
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
    <div className="animate-dash-in flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Promo codes</h1>
        <p className="text-sm text-[var(--gray)]">
          Fixed vouchers credit immediately in Promo Centre; % boost codes credit automatically on deposit approval.
        </p>
      </div>

      <section className="dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-extrabold">Test a promo code for a member</h2>
        <form onSubmit={handleTest} className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--gray)]">Promo Code</label>
            <input
              value={testCode}
              onChange={(e) => setTestCode(e.target.value.toUpperCase())}
              placeholder="WELCOME100"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--gray)]">Member</label>
            <select
              value={testUserId || users[0]?.id || ""}
              onChange={(e) => setTestUserId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--gray)]">Sample Deposit PKR</label>
            <input
              type="number"
              min={0}
              value={testDepositPkr}
              onChange={(e) => setTestDepositPkr(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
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
        className="animate-dash-in grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5 sm:items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-bold">Code *</label>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="OBX2026"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm uppercase"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-bold">Campaign Title *</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. 10% Deposit Boost or Instant Voucher"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Reward Mode</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "fixed" | "percent")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
          >
            <option value="fixed">Fixed PKR (Instant Balance)</option>
            <option value="percent">Percent % (On Deposit Approval)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">
            {type === "fixed" ? "Credit PKR" : "Bonus %"}
          </label>
          <input
            type="number"
            min={1}
            max={10000}
            value={value}
            onChange={(e) => setValue(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>

        {type === "percent" && (
          <div>
            <label className="mb-1 block text-xs font-bold">Max Bonus Cap (PKR)</label>
            <input
              type="number"
              min={10}
              max={50000}
              value={cap}
              onChange={(e) => setCap(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs font-bold">Min Approved Deposit (PKR)</label>
          <input
            type="number"
            min={0}
            value={minDepositPkr}
            onChange={(e) => setMinDepositPkr(Number(e.target.value))}
            placeholder="0 = none"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Audience</label>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value as "all" | "new" | "depositors")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
          >
            <option value="all">All active members</option>
            <option value="new">New members (30d)</option>
            <option value="depositors">Verified depositors only</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Total Limit / Per User</label>
          <div className="flex gap-1.5">
            <input
              type="number"
              min={1}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              title="Total campaign redemptions"
              className="h-10 w-2/3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={perUser}
              onChange={(e) => setPerUser(Number(e.target.value))}
              title="Uses per member"
              className="h-10 w-1/3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
          </div>
        </div>
        <div className="flex items-end gap-2">
          <div className="w-24">
            <label className="mb-1 block text-xs font-bold">Valid Days</label>
            <input
              type="number"
              min={1}
              max={365}
              value={daysValid}
              onChange={(e) => setDaysValid(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
          >
            <Plus className="h-4 w-4" /> Create
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {promos.map((p, idx) => (
          <article
            key={p.id}
            style={{ animationDelay: `${Math.min(idx, 8) * 50}ms` }}
            className="animate-dash-in dash-stat-card flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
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
            <div className="space-y-1 text-xs text-[var(--gray)]">
              <div>
                <b>{p.type === "fixed" ? `PKR ${p.value} instant credit` : `${p.value}% deposit boost (cap PKR ${p.cap})`}</b>
              </div>
              <div>
                Used: <b>{p.used} / {p.limit}</b> · Per user: <b>{p.perUser}</b>
              </div>
              <div>
                Audience: <b className="capitalize">{p.audience}</b>
                {(p.minDepositPkr ?? 0) > 0 ? ` · Min Deposit: PKR ${p.minDepositPkr.toLocaleString()}` : ""}
              </div>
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
                onClick={() => openEditModal(p)}
                aria-label={`Edit ${p.code}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] hover:bg-[var(--light)]"
              >
                <Pencil className="h-3.5 w-3.5" />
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

      <section className="animate-dash-in rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-extrabold">Recent Promo Credits Added to Member Balances ({redemptions.length})</h2>
        {redemptions.length === 0 ? (
          <p className="text-xs text-[var(--gray)]">No promo redemptions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--light)] font-extrabold uppercase text-[var(--gray)]">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Member</th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Deposit Ref</th>
                  <th className="px-3 py-2 text-right">Credited</th>
                </tr>
              </thead>
              <tbody>
                {redemptions.slice(0, 30).map((r) => (
                  <tr key={r.id} className="border-t border-[var(--border)] transition-colors hover:bg-[var(--light)]/40">
                    <td className="px-3 py-2 text-[var(--gray)]">
                      {new Date(r.createdAt).toLocaleString("en-GB")}
                    </td>
                    <td className="px-3 py-2 font-bold">
                      {r.userName} <span className="font-normal text-[var(--gray)]">{r.userHandle}</span>
                    </td>
                    <td className="px-3 py-2 font-extrabold">{r.promoCode}</td>
                    <td className="px-3 py-2 text-[var(--gray)]">{r.depositRequestId || "Instant voucher"}</td>
                    <td className="px-3 py-2 text-right font-extrabold text-[var(--ok-t)] tabular-nums">
                      +{formatPkr(r.amountPaisa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(editPromo)}
        title={editPromo ? `Edit Promo ${editPromo.code}` : ""}
        onClose={() => setEditPromo(null)}
      >
        {editPromo && (
          <form onSubmit={handleEditSave} className="flex flex-col gap-3 text-xs">
            <div>
              <label className="mb-1 block font-bold">Title</label>
              <input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-bold">Mode</label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as "fixed" | "percent")}
                  className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2"
                >
                  <option value="fixed">Fixed PKR</option>
                  <option value="percent">Percent %</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold">{editType === "fixed" ? "Credit PKR" : "Bonus %"}</label>
                <input
                  type="number"
                  min={1}
                  value={editValue}
                  onChange={(e) => setEditValue(Number(e.target.value))}
                  className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3"
                />
              </div>
              {editType === "percent" && (
                <div>
                  <label className="mb-1 block font-bold">Cap PKR</label>
                  <input
                    type="number"
                    min={1}
                    value={editCap}
                    onChange={(e) => setEditCap(Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block font-bold">Min Deposit PKR</label>
                <input
                  type="number"
                  min={0}
                  value={editMinDep}
                  onChange={(e) => setEditMinDep(Number(e.target.value))}
                  className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold">Audience</label>
                <select
                  value={editAudience}
                  onChange={(e) => setEditAudience(e.target.value as "all" | "new" | "depositors")}
                  className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2"
                >
                  <option value="all">All active</option>
                  <option value="new">New (30d)</option>
                  <option value="depositors">Depositors only</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold">Limit / Per User</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={editLimit}
                    onChange={(e) => setEditLimit(Number(e.target.value))}
                    className="h-9 w-2/3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={editPerUser}
                    onChange={(e) => setEditPerUser(Number(e.target.value))}
                    className="h-9 w-1/3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2"
                  />
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="mt-2 h-10 rounded-xl bg-[var(--primary)] font-bold text-[var(--on-primary)]"
            >
              Save Changes
            </button>
          </form>
        )}
      </Modal>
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
  const [prizeType, setPrizeType] = useState<"item" | "credit">("credit");
  const [prize, setPrize] = useState("");
  const [creditAmount, setCreditAmount] = useState(5000);
  const [winnersCount, setWinnersCount] = useState(1);
  const [daysOpen, setDaysOpen] = useState(14);
  const [participationMode, setParticipationMode] = useState<"free" | "deposit_qualified" | "paid_balance">("paid_balance");
  const [entryFeePkr, setEntryFeePkr] = useState(200);
  const [minDepositPkr, setMinDepositPkr] = useState(500);
  const [maxTicketsPerUser, setMaxTicketsPerUser] = useState(3);
  const [maxEntries, setMaxEntries] = useState(0);
  const [requireRealDepositBalance, setRequireRealDepositBalance] = useState(true);
  const [eligibility, setEligibility] = useState<"all" | "active30">("all");
  const [draft, setDraft] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const cleanPrize =
      prize.trim() ||
      (prizeType === "credit" ? `PKR ${Number(creditAmount).toLocaleString()} Wallet Credit` : "Special Prize");
    const res = await fetch("/api/admin/giveaways", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        prize: cleanPrize,
        prizeType,
        creditAmount: prizeType === "credit" ? Number(creditAmount) : 0,
        winnersCount: Number(winnersCount),
        daysOpen: Number(daysOpen) || 14,
        draft,
        eligibility,
        participationMode,
        entryFeePkr: participationMode === "paid_balance" ? Number(entryFeePkr) : 0,
        minDepositPkr: participationMode === "free" ? 0 : Number(minDepositPkr) || 0,
        requireRealDepositBalance: participationMode === "paid_balance" ? requireRealDepositBalance : false,
        maxEntries: Number(maxEntries) || 0,
        maxTicketsPerUser: Number(maxTicketsPerUser) || 1,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Failed", "err");
      return;
    }
    setTitle("");
    setPrize("");
    pushToast("Giveaway created.");
    onRefresh();
  }

  async function handleAction(id: string, action: "draw" | "open" | "close" | "cancel_refund") {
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
    if (action === "draw") launchConfetti();
    pushToast(
      action === "draw"
        ? `Winner(s): ${json.giveaway.winnerNames.join(", ")}`
        : action === "cancel_refund"
          ? `Cancelled & refunded ${json.refundedEntries} entry/entries (${formatPkr(json.refundedPaisa)}).`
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
    const json = await res.json();
    if (!res.ok) {
      pushToast(json.error || "Delete failed", "err");
      return;
    }
    pushToast("Giveaway deleted.");
    onRefresh();
  }

  return (
    <div className="animate-dash-in flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Giveaways &amp; Deposit Draws</h1>
        <p className="text-sm text-[var(--gray)]">
          Configure free draws, deposit-qualified draws, or paid wallet ticket draws with automatic cash prize payouts and cancellation refunds.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--primary)]/20 bg-[var(--info-bg)] p-3.5 text-sm shadow-xs">
        <b>Atomic ledger accounting:</b> Paid wallet entries debit safely in MongoDB transactions, cash prizes auto-credit winner wallets on draw, and <b>Cancel &amp; Refund</b> restores all unrefunded paid tickets atomically. Winners are drawn server-side with <code>crypto.randomInt</code>.
      </div>

      <form
        onSubmit={handleCreate}
        className="animate-dash-in grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4 sm:items-end"
      >
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-bold">Giveaway Title *</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Verified Depositor PKR 5,000 Draw"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Prize Type</label>
          <select
            value={prizeType}
            onChange={(e) => setPrizeType(e.target.value as "item" | "credit")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
          >
            <option value="credit">Wallet Credit (Auto Payout)</option>
            <option value="item">Physical / Item Prize</option>
          </select>
        </div>
        {prizeType === "credit" ? (
          <div>
            <label className="mb-1 block text-xs font-bold">Cash Prize per Winner (PKR)</label>
            <input
              type="number"
              min={50}
              value={creditAmount}
              onChange={(e) => setCreditAmount(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold"
            />
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-bold">Prize Description *</label>
            <input
              required
              value={prize}
              onChange={(e) => setPrize(e.target.value)}
              placeholder="Wireless earbuds / Smartphone"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-bold">Participation Mode</label>
          <select
            value={participationMode}
            onChange={(e) => setParticipationMode(e.target.value as "free" | "deposit_qualified" | "paid_balance")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
          >
            <option value="paid_balance">Paid Entry Fee (From Deposit Wallet)</option>
            <option value="deposit_qualified">Deposit Qualified (No Fee Debited)</option>
            <option value="free">Free Entry</option>
          </select>
        </div>

        {participationMode === "paid_balance" && (
          <div>
            <label className="mb-1 block text-xs font-bold">Entry Fee / Ticket (PKR)</label>
            <input
              type="number"
              min={10}
              value={entryFeePkr}
              onChange={(e) => setEntryFeePkr(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold"
            />
          </div>
        )}

        {participationMode !== "free" && (
          <div>
            <label className="mb-1 block text-xs font-bold">Min Approved Deposit (PKR)</label>
            <input
              type="number"
              min={participationMode === "deposit_qualified" ? 100 : 0}
              value={minDepositPkr}
              onChange={(e) => setMinDepositPkr(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-bold">Winners / Days Open</label>
          <div className="flex gap-1.5">
            <input
              type="number"
              min={1}
              max={20}
              value={winnersCount}
              onChange={(e) => setWinnersCount(Number(e.target.value))}
              title="Winners count"
              className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
            <input
              type="number"
              min={1}
              max={90}
              value={daysOpen}
              onChange={(e) => setDaysOpen(Number(e.target.value))}
              title="Days open"
              className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Max Tickets / User &amp; Pool Cap</label>
          <div className="flex gap-1.5">
            <input
              type="number"
              min={1}
              max={20}
              value={maxTicketsPerUser}
              onChange={(e) => setMaxTicketsPerUser(Number(e.target.value))}
              title="Max tickets per user"
              className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
            <input
              type="number"
              min={0}
              value={maxEntries}
              onChange={(e) => setMaxEntries(Number(e.target.value))}
              placeholder="0 = unlim"
              title="Total pool cap (0 = unlimited)"
              className="h-10 w-1/2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold">Account Eligibility</label>
          <select
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value as "all" | "active30")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-2 text-sm"
          >
            <option value="all">All active members</option>
            <option value="active30">Depositors or active 30d members</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5 text-xs">
          {participationMode === "paid_balance" && (
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={requireRealDepositBalance}
                onChange={(e) => setRequireRealDepositBalance(e.target.checked)}
              />
              Require verified deposits to enter
            </label>
          )}
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} />
            Save as Draft initially
          </label>
        </div>

        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
        >
          <Plus className="h-4 w-4" /> Create Giveaway
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {giveaways.map((g, idx) => (
          <article
            key={g.id}
            style={{ animationDelay: `${Math.min(idx, 6) * 55}ms` }}
            className="animate-dash-in dash-stat-card flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold">{g.title}</h3>
                <p className="text-xs text-[var(--gray)]">
                  {g.prizeType === "credit" ? `Wallet Prize: PKR ${g.creditAmount.toLocaleString()} / winner` : g.prize}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-1.5">
                <Badge
                  variant={
                    g.participationMode === "paid_balance"
                      ? "wait"
                      : g.participationMode === "deposit_qualified"
                        ? "info"
                        : "neu"
                  }
                >
                  {g.participationMode === "paid_balance"
                    ? `Entry PKR ${g.entryFeePkr.toLocaleString()}`
                    : g.participationMode === "deposit_qualified"
                      ? `Min Deposit PKR ${g.minDepositPkr.toLocaleString()}`
                      : "Free"}
                </Badge>
                <Badge
                  variant={
                    g.status === "drawn"
                      ? "ok"
                      : g.status === "cancelled"
                        ? "bad"
                        : g.status === "draft" || g.status === "closed"
                          ? "neu"
                          : "info"
                  }
                >
                  {g.status}
                </Badge>
              </div>
            </div>
            <div className="text-xs text-[var(--gray)]">
              Entrants: <b>{g.entriesCount}</b> · Tickets: <b>{g.ticketsCount}</b>
              {g.maxEntries > 0 ? ` / ${g.maxEntries}` : ""} · Winners needed: <b>{g.winnersCount}</b>
              {g.paidPoolPaisa > 0 ? (
                <>
                  {" "}
                  · Pool: <b className="text-[var(--text)]">{formatPkr(g.paidPoolPaisa)}</b>
                </>
              ) : null}
            </div>
            {g.status === "drawn" ? (
              <div className="rounded-xl bg-[var(--ok-bg)] p-3 text-xs font-bold text-[var(--ok-t)]">
                Winners: {g.winnerNames.join(", ")}
                {g.prizeType === "credit" ? ` · PKR ${g.creditAmount.toLocaleString()} credited to each winner wallet` : ""}
              </div>
            ) : g.status === "cancelled" ? (
              <div className="rounded-xl bg-[var(--bad-bg)] p-3 text-xs font-bold text-[var(--bad-t)]">
                Cancelled · {g.refundedCount} paid entry/entries refunded to wallets
              </div>
            ) : (
              <div className="mt-auto flex flex-wrap gap-2">
                {(g.draft || g.status === "closed") && (
                  <button
                    type="button"
                    onClick={() => handleAction(g.id, "open")}
                    className="h-9 rounded-xl border border-[var(--border)] px-3 text-xs font-bold hover:bg-[var(--light)]"
                  >
                    Open Entries
                  </button>
                )}
                {g.status === "open" && (
                  <button
                    type="button"
                    onClick={() => handleAction(g.id, "close")}
                    className="h-9 rounded-xl border border-[var(--border)] px-3 text-xs font-bold hover:bg-[var(--light)]"
                  >
                    Close
                  </button>
                )}
                <button
                  type="button"
                  disabled={g.entriesCount < g.winnersCount}
                  onClick={() => handleAction(g.id, "draw")}
                  className="h-9 flex-1 rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-[var(--on-primary)] disabled:opacity-45"
                >
                  Draw Winner(s)
                </button>
                {g.paidPoolPaisa > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAction(g.id, "cancel_refund")}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--bad-t)] px-3 text-xs font-bold text-[var(--bad-t)] hover:bg-[var(--bad-bg)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Cancel &amp; Refund
                  </button>
                )}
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
    <div className="animate-dash-in flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Announcements</h1>
        <p className="text-sm text-[var(--gray)]">Publish and pin notices shown on member dashboards.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form
          onSubmit={handlePublish}
          className="dash-stat-card flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs"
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
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] transition hover:-translate-y-0.5 hover:bg-[var(--primary-2)]"
          >
            <Send className="h-4 w-4" /> Publish
          </button>
        </form>

        <section className="dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs">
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
        {announcements.map((a, idx) => (
          <div
            key={a.id}
            style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
            className="animate-dash-in dash-stat-card flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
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
  "Your deposit receipt has been reviewed. Please refresh your wallet balance.",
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
    <div className="animate-dash-in flex flex-col gap-4">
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
              className={`h-9 rounded-full border px-3 text-xs font-bold transition ${
                statusFilter === st
                  ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary)] shadow-xs"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--gray)] hover:border-[var(--primary)]/50"
              }`}
            >
              {st || "All"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-xs">
          {visibleTickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`rounded-xl p-3 text-left transition ${
                current?.id === t.id ? "bg-[var(--tint)] shadow-xs" : "hover:bg-[var(--light)]"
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
          <div key={current.id} className="animate-dash-in flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xs">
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

export type SettingsTab = "general" | "community" | "limits" | "engine" | "security" | "team" | "data";

export function SettingsSection({
  settings,
  team,
  actorRole,
  initialTab = "general",
  onRefresh,
}: {
  settings: PlatformSettingsDTO;
  team: UserDTO[];
  actorRole: AdminRole;
  initialTab?: SettingsTab;
  onRefresh: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [siteName, setSiteName] = useState(settings.siteName);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportHours, setSupportHours] = useState(settings.supportHours);
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [allowRegistration, setAllowRegistration] = useState(settings.allowRegistration);

  const [waUrl, setWaUrl] = useState(settings.whatsappCommunityUrl ?? "");
  const [waTitle, setWaTitle] = useState(settings.whatsappCommunityTitle || DEFAULT_WHATSAPP_TITLE);
  const [waSubtitle, setWaSubtitle] = useState(
    settings.whatsappCommunitySubtitle || DEFAULT_WHATSAPP_SUBTITLE
  );
  const [waEnabled, setWaEnabled] = useState(settings.whatsappCommunityEnabled !== false);

  const [minDep, setMinDep] = useState(settings.minDepositPkr);
  const [maxDep, setMaxDep] = useState(settings.maxDepositPkr);
  const [minWd, setMinWd] = useState(settings.minWithdrawPkr);
  const [depFee, setDepFee] = useState(settings.depositFeePct);
  const [signupBonusPkr, setSignupBonusPkr] = useState(settings.signupBonusPkr ?? 0);
  const [signupBonusOnePerPhone, setSignupBonusOnePerPhone] = useState(
    Boolean(settings.signupBonusOnePerPhone)
  );

  const [parrotLabMode, setParrotLabMode] = useState<"disabled" | "reward_points" | "wallet_pkr">(
    settings.parrotLabMode ?? "wallet_pkr"
  );
  const [parrotPrincipalReturn, setParrotPrincipalReturn] = useState(Boolean(settings.parrotPrincipalReturn));
  const [parrotSettlementMode, setParrotSettlementMode] = useState<"auto_accrual" | "manual_claim">(
    settings.parrotSettlementMode ?? "auto_accrual"
  );
  const [requireRealDepositForParrot, setRequireRealDepositForParrot] = useState(
    settings.requireRealDepositForParrot !== false
  );
  const [networkTrigger, setNetworkTrigger] = useState<"none" | "deposit" | "parrot_activation">(
    settings.networkTrigger ?? "deposit"
  );
  const [networkRequireActiveSponsor, setNetworkRequireActiveSponsor] = useState(
    Boolean(settings.networkRequireActiveSponsor)
  );
  const [maxActiveParrotLiabilityPkr, setMaxActiveParrotLiabilityPkr] = useState(
    settings.maxActiveParrotLiabilityPkr ?? 0
  );
  const [backfilling, setBackfilling] = useState(false);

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
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      pushToast(msg);
      onRefresh();
    } else {
      pushToast(json.error || "Failed to save settings.", "err");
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
    <div className="animate-dash-in flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--gray)]">Platform configuration, security, 2FA, and team RBAC.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["general", "General"],
            ["community", "WhatsApp Community"],
            ["limits", "Limits & Signup Bonus"],
            ["engine", "Parrot & Network Engine"],
            ["security", "Security & 2FA"],
            ["team", "Team & roles"],
            ["data", "Appearance & export"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`h-9 rounded-xl border px-3.5 text-xs font-bold transition ${
              tab === k
                ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary)] shadow-xs"
                : "border-[var(--border)] bg-[var(--card)] text-[var(--gray)] hover:border-[var(--primary)]/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div key={tab} className="animate-dash-in flex flex-col gap-5">
      {tab === "community" && (() => {
        const waCheck = normalizeWhatsappCommunityUrl(waUrl);
        const validWaUrl = waCheck.ok ? waCheck.url : "";
        return (
          <div className="flex flex-col gap-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!waCheck.ok) {
                  pushToast(waCheck.error, "err");
                  return;
                }
                setWaUrl(waCheck.url);
                savePatch(
                  {
                    whatsappCommunityUrl: waCheck.url,
                    whatsappCommunityTitle: waTitle.trim() || DEFAULT_WHATSAPP_TITLE,
                    whatsappCommunitySubtitle: waSubtitle.trim() || DEFAULT_WHATSAPP_SUBTITLE,
                    whatsappCommunityEnabled: waEnabled,
                  },
                  waCheck.url
                    ? "WhatsApp Community link updated for member dashboard."
                    : "WhatsApp Community link cleared."
                );
              }}
              className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold">WhatsApp Community Link Provider</h2>
                  <p className="text-xs text-[var(--gray)]">
                    Configure the official WhatsApp Community, Group, or Channel invite shown on every member&apos;s dashboard.
                  </p>
                </div>
                <Badge variant={waEnabled && validWaUrl ? "ok" : "neu"}>
                  {waEnabled && validWaUrl ? "Live on Dashboard" : "Not Visible"}
                </Badge>
              </div>

              <label className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--light)]/60 p-3.5 text-sm font-semibold">
                <div>
                  <div>Show WhatsApp Community Card on Member Dashboard</div>
                  <div className="text-xs font-normal text-[var(--gray)]">
                    Toggle visibility without losing your saved WhatsApp invite URL.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={waEnabled}
                  onChange={(e) => setWaEnabled(e.target.checked)}
                />
              </label>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  WhatsApp Community / Group / Channel Invite URL
                </label>
                <input
                  type="text"
                  value={waUrl}
                  onChange={(e) => setWaUrl(e.target.value)}
                  placeholder="https://chat.whatsapp.com/YourCommunityInviteCode"
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 font-mono text-sm"
                />
                {!waCheck.ok ? (
                  <p className="mt-1 text-xs font-semibold text-[var(--bad-t)]">{waCheck.error}</p>
                ) : (
                  <p className="mt-1 text-xs text-[var(--gray)]">
                    Accepted formats: <code>https://chat.whatsapp.com/...</code>,{" "}
                    <code>https://whatsapp.com/channel/...</code>, or <code>https://wa.me/...</code>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Card Headline</label>
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={waTitle}
                    onChange={(e) => setWaTitle(e.target.value)}
                    placeholder={DEFAULT_WHATSAPP_TITLE}
                    className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold">Member Callout / Subtitle</label>
                  <textarea
                    rows={2}
                    maxLength={180}
                    value={waSubtitle}
                    onChange={(e) => setWaSubtitle(e.target.value)}
                    placeholder={DEFAULT_WHATSAPP_SUBTITLE}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
                >
                  Save Community Link
                </button>
                {validWaUrl && (
                  <a
                    href={validWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--light)] px-4 text-xs font-bold hover:border-[var(--primary)]"
                  >
                    Test Invite Link →
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setWaTitle(DEFAULT_WHATSAPP_TITLE);
                    setWaSubtitle(DEFAULT_WHATSAPP_SUBTITLE);
                  }}
                  className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] px-3.5 text-xs font-bold text-[var(--gray)]"
                >
                  Reset Default Text
                </button>
                {waUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setWaUrl("");
                      savePatch({ whatsappCommunityUrl: "" }, "WhatsApp Community link removed.");
                    }}
                    className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] px-3.5 text-xs font-bold text-[var(--bad-t)]"
                  >
                    Clear Link
                  </button>
                )}
              </div>
            </form>

            <div>
              <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[var(--gray)]">
                Live Member Dashboard Preview
              </div>
              <WhatsappCommunityCard
                url={validWaUrl}
                title={waTitle}
                subtitle={waSubtitle}
                enabled={waEnabled}
                previewMode
                onCopy={(msg) => pushToast(msg)}
              />
            </div>
          </div>
        );
      })()}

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
                signupBonusPkr: Math.max(0, Number(signupBonusPkr) || 0),
                signupBonusOnePerPhone,
              },
              "Limits & first-time signup bonus saved."
            );
          }}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-bold">Minimum deposit (PKR)</label>
            <input
              type="number"
              min={10}
              value={minDep}
              onChange={(e) => setMinDep(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Maximum deposit (PKR)</label>
            <input
              type="number"
              min={100}
              value={maxDep}
              onChange={(e) => setMaxDep(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Minimum withdrawal (PKR)</label>
            <input
              type="number"
              min={50}
              value={minWd}
              onChange={(e) => setMinWd(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Deposit fee (%)</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              value={depFee}
              onChange={(e) => setDepFee(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>

          <div className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--light)] p-4 sm:col-span-2">
            <h3 className="text-sm font-extrabold">First-Time Member Signup Bonus</h3>
            <p className="mt-0.5 text-xs text-[var(--gray)]">
              Automatically credit a welcome PKR amount when a new member signs up for the first time. Set 0 to disable.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold">Signup Bonus Amount (PKR · 0 = Disabled)</label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={signupBonusPkr}
                  onChange={(e) => setSignupBonusPkr(Math.max(0, Number(e.target.value) || 0))}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
                />
              </div>
              <label className="flex items-center justify-between gap-2 self-end rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2.5 text-xs font-bold">
                <span>Limit 1 bonus per phone number</span>
                <input
                  type="checkbox"
                  checked={signupBonusOnePerPhone}
                  onChange={(e) => setSignupBonusOnePerPhone(e.target.checked)}
                />
              </label>
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)]"
            >
              Save Limits &amp; Signup Bonus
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

      {tab === "engine" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            savePatch(
              {
                parrotLabMode,
                parrotPrincipalReturn,
                parrotSettlementMode,
                requireRealDepositForParrot,
                networkTrigger,
                networkRequireActiveSponsor,
                maxActiveParrotLiabilityPkr: Number(maxActiveParrotLiabilityPkr) || 0,
              },
              "Parrot Lab & Team Network engine policy saved."
            );
          }}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <h2 className="text-base font-extrabold">Parrot Lab &amp; Team Network Policy (Owner Only)</h2>
            <p className="text-xs text-[var(--gray)]">
              Control live tier yields, principal behavior, referral commission triggers, and upline qualification rules.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Parrot Lab Payout Mode</label>
            <select
              value={parrotLabMode}
              onChange={(e) => setParrotLabMode(e.target.value as "disabled" | "reward_points" | "wallet_pkr")}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold"
            >
              <option value="wallet_pkr">Live PKR Balance (Customer Collects to Wallet)</option>
              <option value="reward_points">Non-Withdrawable Reward Credits</option>
              <option value="disabled">Paused / Disabled</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Principal Action at Maturity</label>
            <select
              value={parrotPrincipalReturn ? "return" : "consumed"}
              onChange={(e) => setParrotPrincipalReturn(e.target.value === "return")}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold"
            >
              <option value="consumed">Consumed Package (Daily Yields Only)</option>
              <option value="return">Return Principal to Wallet After Cycle</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Daily Yield Accrual Rule</label>
            <select
              value={parrotSettlementMode}
              onChange={(e) => setParrotSettlementMode(e.target.value as "auto_accrual" | "manual_claim")}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold"
            >
              <option value="auto_accrual">Auto-Accrue Every 24h (Customer Collects Manually)</option>
              <option value="manual_claim">Strict Daily Check-In (1 Day Per Click)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Team Network Commission Trigger</label>
            <select
              value={networkTrigger}
              onChange={(e) => setNetworkTrigger(e.target.value as "none" | "deposit" | "parrot_activation")}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold"
            >
              <option value="deposit">On Deposit Approval (When Deposit Is Approved)</option>
              <option value="parrot_activation">On Parrot Tier Activation (When Downline Commits Funds)</option>
              <option value="none">Paused / Referral Tracking Only</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs font-bold">
            <span>Require Approved Real Deposits to Activate Parrots</span>
            <input
              type="checkbox"
              checked={requireRealDepositForParrot}
              onChange={(e) => setRequireRealDepositForParrot(e.target.checked)}
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs font-bold">
            <span>Require Uplines to Hold Active Deposit or Parrot to Earn Commissions</span>
            <input
              type="checkbox"
              checked={networkRequireActiveSponsor}
              onChange={(e) => setNetworkRequireActiveSponsor(e.target.checked)}
            />
          </label>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">
              Global Active Parrot Cap (PKR · 0 = Uncapped)
            </label>
            <input
              type="number"
              min={0}
              value={maxActiveParrotLiabilityPkr}
              onChange={(e) => setMaxActiveParrotLiabilityPkr(Math.max(0, Number(e.target.value) || 0))}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-bold tabular-nums"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-2">
            <button
              type="button"
              disabled={backfilling}
              onClick={async () => {
                setBackfilling(true);
                try {
                  const res = await fetch("/api/admin/parrot-positions", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "backfill_referrals" }),
                  });
                  const json = await res.json();
                  if (res.ok) {
                    pushToast(`Backfilled upline chains for ${json.updatedCount ?? 0} existing member(s).`);
                    onRefresh();
                  } else {
                    pushToast(json.error || "Backfill failed.", "err");
                  }
                } finally {
                  setBackfilling(false);
                }
              }}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--light)] px-4 text-xs font-bold"
            >
              {backfilling ? "Syncing Referral Tree..." : "Sync Legacy Referral Tree"}
            </button>

            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--primary)] px-5 text-sm font-bold text-[var(--on-primary)]"
            >
              Save Engine Settings
            </button>
          </div>
        </form>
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
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-[var(--on-primary)] transition hover:bg-[var(--primary-2)]"
            >
              <Download className="h-4 w-4" /> Export JSON
            </button>
          </div>
        </section>
      )}
      </div>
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
    <div className="animate-dash-in flex flex-col gap-4">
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
          className="h-10 min-w-[240px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none transition focus:border-[var(--primary)]"
        />
        <button
          type="button"
          onClick={exportCsv}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-bold transition hover:bg-[var(--light)]"
        >
          Export CSV
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xs">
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
                <tr key={l.id} className="border-t border-[var(--border)] transition-colors hover:bg-[var(--light)]/40">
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

export function TransactionsSection({
  deposits,
  withdrawals,
  ledger,
  settings,
  onRefresh,
}: {
  deposits: DepositDTO[];
  withdrawals: WithdrawalDTO[];
  ledger: LedgerEntryDTO[];
  settings?: PlatformSettingsDTO | null;
  onRefresh: () => void;
}) {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<"dep" | "wd" | "ledger">("dep");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [query, setQuery] = useState("");
  const [activeDeposit, setActiveDeposit] = useState<DepositDTO | null>(null);
  const [activeWithdrawal, setActiveWithdrawal] = useState<WithdrawalDTO | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [payoutRef, setPayoutRef] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [configOpen, setConfigOpen] = useState(false);
  const [minDepCfg, setMinDepCfg] = useState<number>(settings?.minDepositPkr ?? 100);
  const [maxDepCfg, setMaxDepCfg] = useState<number>(settings?.maxDepositPkr ?? 500000);
  const [feeDepCfg, setFeeDepCfg] = useState<number>(settings?.depositFeePct ?? 1);
  const [accountsDraft, setAccountsDraft] = useState<DepositAccountConfig[]>(
    settings?.depositAccounts ?? []
  );
  const [savingDepConfig, setSavingDepConfig] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setMinDepCfg(settings.minDepositPkr);
    setMaxDepCfg(settings.maxDepositPkr);
    setFeeDepCfg(settings.depositFeePct);
    setAccountsDraft((settings.depositAccounts ?? []).map((a) => ({ ...a })));
  }, [settings]);

  function addDepositAccount() {
    if (accountsDraft.length >= 12) return;
    setAccountsDraft((prev) => [
      ...prev,
      {
        id: `DA-${Date.now()}-${prev.length + 1}`,
        bankName: BANK_OPTIONS[0],
        accountTitle: "",
        accountNumber: "",
        iban: "",
        instructions: "",
        enabled: true,
      },
    ]);
  }

  async function saveDepositConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingDepConfig(true);
    try {
      const res = await fetch("/api/admin/deposit-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minDepositPkr: Number(minDepCfg),
          maxDepositPkr: Number(maxDepCfg),
          depositFeePct: Number(feeDepCfg),
          depositAccounts: accountsDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Could not save deposit configuration.", "err");
        return;
      }
      pushToast("Deposit receiving accounts & limits saved.");
      setConfigOpen(false);
      onRefresh();
    } finally {
      setSavingDepConfig(false);
    }
  }

  const pendDepCount = deposits.filter((d) => d.status === "pending").length;
  const pendWdCount = withdrawals.filter((w) => w.status === "pending").length;
  const approvedDepTotal = deposits
    .filter((d) => d.status === "approved")
    .reduce((acc, d) => acc + d.netPaisa, 0);
  const approvedWdTotal = withdrawals
    .filter((w) => w.status === "approved")
    .reduce((acc, w) => acc + w.amountPaisa, 0);

  const filteredDeps = deposits.filter(
    (d) =>
      (!statusFilter || d.status === statusFilter) &&
      (!query.trim() ||
        `${d.userName} ${d.userHandle} ${d.txRef} ${d.bankName} ${d.id}`
          .toLowerCase()
          .includes(query.toLowerCase()))
  );

  const filteredWds = withdrawals.filter(
    (w) =>
      (!statusFilter || w.status === statusFilter) &&
      (!query.trim() ||
        `${w.userName} ${w.userHandle} ${w.bankName} ${w.payoutRef} ${w.id}`
          .toLowerCase()
          .includes(query.toLowerCase()))
  );

  const filteredLedger = ledger.filter(
    (l) =>
      !query.trim() ||
      `${l.userId} ${l.kind} ${l.referenceId} ${l.description}`
        .toLowerCase()
        .includes(query.toLowerCase())
  );

  async function submitDepositDecision(decision: "approve" | "reject") {
    if (!activeDeposit) return;
    if (decision === "reject" && reviewNote.trim().length < 3) {
      pushToast("Enter a rejection reason (3+ chars).", "err");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "deposit",
          id: activeDeposit.id,
          decision,
          note: reviewNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Review failed", "err");
        return;
      }
      pushToast(`Deposit ${activeDeposit.txRef} ${decision === "approve" ? "approved" : "rejected"}.`);
      setActiveDeposit(null);
      setReviewNote("");
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function submitWithdrawalDecision(decision: "approve" | "reject") {
    if (!activeWithdrawal) return;
    if (decision === "approve" && payoutRef.trim().length < 3) {
      pushToast("Enter bank payout reference to approve.", "err");
      return;
    }
    if (decision === "reject" && reviewNote.trim().length < 3) {
      pushToast("Enter rejection reason to refund balance.", "err");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "withdrawal",
          id: activeWithdrawal.id,
          decision,
          payoutRef: payoutRef.trim(),
          note: reviewNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Review failed", "err");
        return;
      }
      pushToast(
        decision === "approve"
          ? `Withdrawal ${activeWithdrawal.id} settled.`
          : `Withdrawal rejected and balance refunded.`
      );
      setActiveWithdrawal(null);
      setPayoutRef("");
      setReviewNote("");
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-dash-in flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Transactions</h1>
        <p className="text-sm text-[var(--gray)]">
          ACID transaction review queue with Cloudinary authenticated receipt verification.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Pending deposits", String(pendDepCount)],
          ["Pending withdrawals", String(pendWdCount)],
          ["Approved deposits", formatPkr(approvedDepTotal)],
          ["Settled withdrawals", formatPkr(approvedWdTotal)],
        ].map(([label, val], idx) => (
          <div
            key={label}
            style={{ animationDelay: `${idx * 50}ms` }}
            className="animate-dash-in dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs"
          >
            <div className="text-xl font-extrabold tabular-nums">{val}</div>
            <div className="text-xs font-semibold text-[var(--gray)]">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--card)] p-1">
          {(
            [
              ["dep", `Deposits (${pendDepCount})`],
              ["wd", `Withdrawals (${pendWdCount})`],
              ["ledger", `Ledger (${ledger.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                tab === id
                  ? "bg-[var(--primary)] text-[var(--on-primary)]"
                  : "text-[var(--gray)] hover:text-[var(--text)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {tab !== "ledger" && (
            <div className="flex gap-1">
              {["", "pending", "approved", "rejected"].map((st) => (
                <button
                  key={st || "all"}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    statusFilter === st
                      ? "bg-[var(--tint)] text-[var(--primary)]"
                      : "border border-[var(--border)] bg-[var(--card)] text-[var(--gray)]"
                  }`}
                >
                  {st || "All"}
                </button>
              ))}
            </div>
          )}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search member, bank, ref..."
            className="h-9 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      {tab === "dep" && (
        <div className="animate-dash-in flex flex-col gap-4">
          <section className="dash-stat-card rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold">Deposit Receiving Accounts &amp; Limits</h2>
                <p className="text-xs text-[var(--gray)]">
                  {(settings?.depositAccounts ?? []).filter((a) => a.enabled).length} active receiving account(s) ·
                  Min <b>PKR {(settings?.minDepositPkr ?? minDepCfg).toLocaleString()}</b> ·
                  Max <b>PKR {(settings?.maxDepositPkr ?? maxDepCfg).toLocaleString()}</b> ·
                  Fee <b>{settings?.depositFeePct ?? feeDepCfg}%</b>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfigOpen((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-[var(--on-primary)]"
              >
                <Pencil className="h-3.5 w-3.5" />
                {configOpen ? "Close Deposit Setup" : "Manage Accounts & Min/Max Limits"}
              </button>
            </div>

            {configOpen && (
              <form onSubmit={saveDepositConfig} className="mt-4 flex flex-col gap-4 border-t border-[var(--border)] pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold">Minimum Deposit (PKR)</label>
                    <input
                      required
                      type="number"
                      min={10}
                      max={100000}
                      value={minDepCfg}
                      onChange={(e) => setMinDepCfg(Number(e.target.value))}
                      className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">Maximum Deposit (PKR)</label>
                    <input
                      required
                      type="number"
                      min={100}
                      max={10000000}
                      value={maxDepCfg}
                      onChange={(e) => setMaxDepCfg(Number(e.target.value))}
                      className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">Deposit Fee (%)</label>
                    <input
                      required
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      value={feeDepCfg}
                      onChange={(e) => setFeeDepCfg(Number(e.target.value))}
                      className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase text-[var(--gray)]">
                    Receiving Bank / Wallet Details Shown to Customers
                  </div>
                  <button
                    type="button"
                    onClick={addDepositAccount}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--light)] px-3 text-xs font-bold"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Deposit Account
                  </button>
                </div>

                {accountsDraft.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--gray)]">
                    No deposit accounts added yet. Click <b>+ Add Deposit Account</b> to enter bank or mobile wallet details for customers.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {accountsDraft.map((acc, idx) => (
                      <div
                        key={acc.id || idx}
                        className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] bg-[var(--light)] p-3 sm:grid-cols-2 lg:grid-cols-[150px_1fr_1fr_1fr_1fr_auto]"
                      >
                        <select
                          value={acc.bankName}
                          onChange={(e) => {
                            const next = [...accountsDraft];
                            next[idx] = { ...acc, bankName: e.target.value };
                            setAccountsDraft(next);
                          }}
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 text-xs font-bold"
                        >
                          {BANK_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                        <input
                          required
                          value={acc.accountTitle}
                          onChange={(e) => {
                            const next = [...accountsDraft];
                            next[idx] = { ...acc, accountTitle: e.target.value };
                            setAccountsDraft(next);
                          }}
                          placeholder="Account Holder Name *"
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-semibold"
                        />
                        <input
                          required
                          value={acc.accountNumber}
                          onChange={(e) => {
                            const next = [...accountsDraft];
                            next[idx] = { ...acc, accountNumber: e.target.value };
                            setAccountsDraft(next);
                          }}
                          placeholder="Account / Mobile No *"
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-bold"
                        />
                        <input
                          value={acc.iban || ""}
                          onChange={(e) => {
                            const next = [...accountsDraft];
                            next[idx] = { ...acc, iban: e.target.value };
                            setAccountsDraft(next);
                          }}
                          placeholder="IBAN (optional)"
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs"
                        />
                        <input
                          value={acc.instructions || ""}
                          onChange={(e) => {
                            const next = [...accountsDraft];
                            next[idx] = { ...acc, instructions: e.target.value };
                            setAccountsDraft(next);
                          }}
                          placeholder="Instructions (optional)"
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <label className="flex items-center gap-1 text-xs font-bold">
                            <input
                              type="checkbox"
                              checked={acc.enabled !== false}
                              onChange={(e) => {
                                const next = [...accountsDraft];
                                next[idx] = { ...acc, enabled: e.target.checked };
                                setAccountsDraft(next);
                              }}
                            />
                            Active
                          </label>
                          <button
                            type="button"
                            onClick={() => setAccountsDraft((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove account"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--bad-t)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingDepConfig}
                    className="h-9 rounded-xl bg-[var(--ok-t)] px-4 text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    {savingDepConfig ? "Saving..." : "Save Deposit Accounts & Limits"}
                  </button>
                </div>
              </form>
            )}
          </section>

          <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)]">
            <table className="w-full text-left text-sm">
            <thead className="bg-[var(--light)] text-xs font-extrabold uppercase text-[var(--gray)]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Bank &amp; TX Ref</th>
                <th className="px-4 py-3">Gross / Net</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredDeps.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[var(--gray)]">
                    No deposit requests match this filter.
                  </td>
                </tr>
              )}
              {filteredDeps.map((d) => (
                <tr key={d.id} className="border-t border-[var(--border)] hover:bg-[var(--light)]/40">
                  <td className="px-4 py-3">
                    <div className="font-bold">{d.userName}</div>
                    <div className="text-xs text-[var(--gray)]">{d.userHandle}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-bold">{d.bankName}</div>
                    <div className="text-[var(--gray)]">{d.txRef}</div>
                    {d.destinationAccountLabel && (
                      <div className="text-[11px] text-[var(--primary)]">
                        To: {d.destinationAccountLabel}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    <div className="font-extrabold">{formatPkr(d.netPaisa)}</div>
                    <div className="text-[var(--gray)]">
                      Gross {formatPkr(d.amountPaisa)} · Fee {formatPkr(d.feePaisa)}
                    </div>
                    {d.promoCode && (
                      <div className="mt-0.5 text-[11px] font-bold text-[var(--primary)]">
                        Promo {d.promoCode} (+{formatPkr(d.promoBonusPaisa ?? 0)})
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        d.status === "approved" ? "ok" : d.status === "rejected" ? "bad" : "wait"
                      }
                    >
                      {d.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--gray)]">
                    {new Date(d.createdAt).toLocaleDateString("en-GB")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDeposit(d);
                        setReviewNote(d.note || "");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold hover:bg-[var(--light)]"
                    >
                      <Eye className="h-3.5 w-3.5" /> {d.status === "pending" ? "Review" : "View"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {tab === "wd" && (
        <div className="animate-dash-in overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--light)] text-xs font-extrabold uppercase text-[var(--gray)]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Destination Bank</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredWds.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[var(--gray)]">
                    No withdrawal requests match this filter.
                  </td>
                </tr>
              )}
              {filteredWds.map((w) => (
                <tr key={w.id} className="border-t border-[var(--border)] hover:bg-[var(--light)]/40">
                  <td className="px-4 py-3">
                    <div className="font-bold">{w.userName}</div>
                    <div className="text-xs text-[var(--gray)]">{w.userHandle}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-bold">{w.bankName}</div>
                    <div className="text-[var(--gray)]">
                      {w.accountName} · {w.accountNumber}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-extrabold tabular-nums">
                    {formatPkr(w.amountPaisa)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        w.status === "approved" ? "ok" : w.status === "rejected" ? "bad" : "wait"
                      }
                    >
                      {w.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--gray)]">
                    {new Date(w.createdAt).toLocaleDateString("en-GB")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveWithdrawal(w);
                        setPayoutRef(w.payoutRef || "");
                        setReviewNote(w.note || "");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold hover:bg-[var(--light)]"
                    >
                      <Eye className="h-3.5 w-3.5" /> {w.status === "pending" ? "Review" : "View"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "ledger" && (
        <div className="animate-dash-in overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--light)] text-xs font-extrabold uppercase text-[var(--gray)]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Delta</th>
                <th className="px-4 py-3 text-right">After</th>
              </tr>
            </thead>
            <tbody>
              {filteredLedger.map((e) => (
                <tr key={e.id} className="border-t border-[var(--border)] text-xs transition-colors hover:bg-[var(--light)]/40">
                  <td className="px-4 py-3 text-[var(--gray)]">
                    {new Date(e.createdAt).toLocaleString("en-GB")}
                  </td>
                  <td className="px-4 py-3 font-bold">{e.userId}</td>
                  <td className="px-4 py-3">
                    <Badge variant={e.amountPaisa >= 0 ? "ok" : "wait"}>{e.kind}</Badge>
                  </td>
                  <td className="px-4 py-3">{e.description}</td>
                  <td
                    className={`px-4 py-3 text-right font-extrabold tabular-nums ${
                      e.amountPaisa >= 0 ? "text-[var(--ok-t)]" : "text-[var(--bad-t)]"
                    }`}
                  >
                    {e.amountPaisa >= 0 ? "+" : ""}
                    {formatPkr(e.amountPaisa)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatPkr(e.balanceAfterPaisa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={Boolean(activeDeposit)}
        title={activeDeposit ? `Deposit ${activeDeposit.txRef}` : ""}
        subtitle={activeDeposit ? `${activeDeposit.userName} · ${activeDeposit.bankName}` : ""}
        onClose={() => setActiveDeposit(null)}
      >
        {activeDeposit && (
          <div className="flex flex-col gap-4 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-[var(--light)] p-3.5 text-xs">
              <dt className="text-[var(--gray)]">Sender</dt>
              <dd className="text-right font-bold">
                {activeDeposit.accountName} ({activeDeposit.accountNumber})
              </dd>
              {activeDeposit.destinationAccountLabel && (
                <>
                  <dt className="text-[var(--gray)]">Sent To Account</dt>
                  <dd className="text-right font-bold text-[var(--primary)]">
                    {activeDeposit.destinationAccountLabel}
                  </dd>
                </>
              )}
              <dt className="text-[var(--gray)]">Gross Amount</dt>
              <dd className="text-right font-bold tabular-nums">{formatPkr(activeDeposit.amountPaisa)}</dd>
              <dt className="text-[var(--gray)]">Fee</dt>
              <dd className="text-right tabular-nums">{formatPkr(activeDeposit.feePaisa)}</dd>
              <dt className="text-[var(--gray)]">Net Wallet Credit</dt>
              <dd className="text-right text-sm font-extrabold text-[var(--primary)] tabular-nums">
                {formatPkr(activeDeposit.netPaisa)}
              </dd>
              {activeDeposit.promoCode && (
                <>
                  <dt className="text-[var(--gray)]">Attached Promo ({activeDeposit.promoCode})</dt>
                  <dd className="text-right font-extrabold text-[var(--ok-t)] tabular-nums">
                    +{formatPkr(activeDeposit.promoBonusPaisa ?? 0)}
                  </dd>
                </>
              )}
              <dt className="text-[var(--gray)]">Status</dt>
              <dd className="text-right">
                <Badge
                  variant={
                    activeDeposit.status === "approved"
                      ? "ok"
                      : activeDeposit.status === "rejected"
                        ? "bad"
                        : "wait"
                  }
                >
                  {activeDeposit.status}
                </Badge>
              </dd>
            </dl>

            <div>
              <div className="mb-1.5 text-xs font-extrabold uppercase text-[var(--gray)]">
                Authenticated Payment Proof
              </div>
              {activeDeposit.receiptPublicId ? (
                <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--light)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/uploads/view?depositId=${encodeURIComponent(activeDeposit.id)}`}
                    alt={`Receipt for ${activeDeposit.txRef}`}
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--gray)]">
                  No receipt image attached.
                </div>
              )}
            </div>

            {activeDeposit.status === "pending" ? (
              <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional approval note or mandatory rejection reason..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--card)] p-2.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitDepositDecision("approve")}
                    className="h-10 rounded-xl bg-[var(--ok-t)] text-xs font-bold text-white"
                  >
                    Approve &amp; Credit
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitDepositDecision("reject")}
                    className="h-10 rounded-xl bg-[var(--bad-t)] text-xs font-bold text-white"
                  >
                    Reject Request
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[var(--light)] p-3 text-xs text-[var(--gray)]">
                Reviewed by <b>{activeDeposit.reviewedBy || "Staff"}</b>
                {activeDeposit.note ? ` · Note: ${activeDeposit.note}` : ""}
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Drawer
        open={Boolean(activeWithdrawal)}
        title={activeWithdrawal ? `Withdrawal ${activeWithdrawal.id}` : ""}
        subtitle={
          activeWithdrawal ? `${activeWithdrawal.userName} · ${activeWithdrawal.bankName}` : ""
        }
        onClose={() => setActiveWithdrawal(null)}
      >
        {activeWithdrawal && (
          <div className="flex flex-col gap-4 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-[var(--light)] p-3.5 text-xs">
              <dt className="text-[var(--gray)]">Recipient Bank</dt>
              <dd className="text-right font-bold">{activeWithdrawal.bankName}</dd>
              <dt className="text-[var(--gray)]">Account Title</dt>
              <dd className="text-right font-bold">{activeWithdrawal.accountName}</dd>
              <dt className="text-[var(--gray)]">Account / IBAN</dt>
              <dd className="text-right font-bold">{activeWithdrawal.accountNumber}</dd>
              <dt className="text-[var(--gray)]">Held Amount</dt>
              <dd className="text-right text-sm font-extrabold text-[var(--primary)] tabular-nums">
                {formatPkr(activeWithdrawal.amountPaisa)}
              </dd>
            </dl>

            {activeWithdrawal.status === "pending" ? (
              <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
                <input
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  placeholder="Bank payout reference (required to approve)"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs"
                />
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Note / rejection reason (refunds held funds to balance)"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--card)] p-2.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitWithdrawalDecision("approve")}
                    className="h-10 rounded-xl bg-[var(--ok-t)] text-xs font-bold text-white"
                  >
                    Approve &amp; Settle
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitWithdrawalDecision("reject")}
                    className="h-10 rounded-xl bg-[var(--bad-t)] text-xs font-bold text-white"
                  >
                    Reject &amp; Refund
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[var(--light)] p-3 text-xs text-[var(--gray)]">
                Reviewed by <b>{activeWithdrawal.reviewedBy || "Staff"}</b>
                {activeWithdrawal.payoutRef ? ` · Ref: ${activeWithdrawal.payoutRef}` : ""}
                {activeWithdrawal.note ? ` · Note: ${activeWithdrawal.note}` : ""}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
