"use client";

import { Check, Loader2, ShieldAlert, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Skill, SkillStatus } from "@/types/database";
import { useAuth } from "@/components/AuthProvider";
import { ListPageSkeleton } from "@/components/Skeletons";

type QueueFilter = "pending" | "approved" | "rejected" | "all";

export function AdminQueueClient() {
  const { user, profile, loading: authLoading, openAuthDialog } = useAuth();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [filter, setFilter] = useState<QueueFilter>("pending");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = profile?.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    const supabase = createClient();

    async function load() {
      setLoading(true);
      setError(null);
      const { data, error: queryErr } = await supabase
        .from("skills")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (!active) return;
      if (queryErr) {
        setError(queryErr.message);
      } else {
        setSkills((data ?? []) as Skill[]);
      }
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  async function updateStatus(id: string, nextStatus: SkillStatus) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/skills/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(payload.error || "Update failed.");
      setSkills((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update skill.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeSkill(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/skills/${id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(payload.error || "Delete failed.");
      setSkills((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove skill.");
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading) {
    return <p className="text-[14px] text-muted">Checking permissions…</p>;
  }

  if (!user) {
    return (
      <div className="rounded-[12px] bg-surface px-6 py-14 text-center">
        <h2 className="text-[17px] font-medium text-foreground">
          Sign in required
        </h2>
        <p className="mt-1.5 text-[14px] text-muted">
          Only admins can review and approve submitted skills.
        </p>
        <button
          type="button"
          onClick={() => openAuthDialog("/admin")}
          className="btn-primary mt-5 inline-flex items-center px-5 py-2 text-[14px]"
        >
          Sign in
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="rounded-[12px] border border-border bg-surface/60 px-6 py-14 text-center">
        <ShieldAlert
          size={28}
          strokeWidth={1.75}
          className="mx-auto text-muted"
          aria-hidden="true"
        />
        <h2 className="mt-3 text-[17px] font-medium text-foreground">
          Admin access required
        </h2>
        <p className="mt-1.5 text-[14px] text-muted">
          Your account does not have permission to access the review queue.
        </p>
      </div>
    );
  }

  const visible =
    filter === "all" ? skills : skills.filter((s) => s.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(["pending", "approved", "rejected", "all"] as const).map((tab) => {
          const count =
            tab === "all"
              ? skills.length
              : skills.filter((s) => s.status === tab).length;
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium capitalize ${
                active
                  ? "bg-chip-active-bg text-chip-active-fg"
                  : "bg-surface text-foreground/85 hover:bg-surface-hover"
              }`}
            >
              <span>{tab}</span>
              <span className="tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[10px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13.5px] text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <ListPageSkeleton cards={6} />
      ) : visible.length === 0 ? (
        <div className="rounded-[12px] bg-surface px-6 py-12 text-center text-[14px] text-muted">
          No {filter === "all" ? "" : filter} skills in the queue.
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((skill) => {
            const busy = busyId === skill.id;
            return (
              <li
                key={skill.id}
                className="rounded-[12px] border border-border bg-background p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15.5px] font-medium text-foreground">
                        {skill.title}
                      </h2>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] font-medium text-muted">
                        {skill.category}
                      </span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] font-medium capitalize text-foreground">
                        {skill.status}
                      </span>
                    </div>
                    <p className="text-[13.5px] text-muted">
                      {skill.description}
                    </p>
                    <details className="pt-1">
                      <summary className="cursor-pointer text-[12.5px] font-medium text-primary hover:underline">
                        Preview instructions
                      </summary>
                      <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-[10px] bg-surface p-3 font-mono text-[12px] text-foreground">
                        {skill.instructions}
                      </pre>
                    </details>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {skill.status !== "approved" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateStatus(skill.id, "approved")}
                        className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] disabled:opacity-60"
                      >
                        {busy ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Check size={13} strokeWidth={2.25} />
                        )}
                        <span>Approve</span>
                      </button>
                    )}
                    {skill.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateStatus(skill.id, "rejected")}
                        className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] disabled:opacity-60"
                      >
                        <X size={13} strokeWidth={2} />
                        <span>Reject</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeSkill(skill.id)}
                      aria-label={`Remove ${skill.title}`}
                      className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] text-red-600 disabled:opacity-60"
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
