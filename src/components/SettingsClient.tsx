"use client";

import { Check, Loader2, LogOut, ShieldCheck, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useSettings } from "@/components/SettingsProvider";
import { PageShell } from "@/components/PageShell";
import { AnimatedToggle } from "@/components/reactbits/AnimatedToggle";
import { AgentIcon } from "@/components/AgentIcon";
import { SUPPORTED_AGENTS, type SupportedAgent } from "@/lib/agents";
import { createClient } from "@/lib/supabase/client";

export function SettingsClient() {
  const { user, profile, loading, refreshProfile, signOut } = useAuth();
  const { showCardLabels, toggleCardLabels, soundEnabled, toggleSound } =
    useSettings();

  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [githubHandle, setGithubHandle] = useState("");
  const [preferredAgents, setPreferredAgents] = useState<SupportedAgent[]>([]);
  const [marketingOptIn, setMarketingOptIn] = useState(true);

  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    if (!user) return;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const frame = window.requestAnimationFrame(() => {
      setDisplayName(
        profile?.name ||
          (typeof meta.full_name === "string" ? meta.full_name : "") ||
          user.email?.split("@")[0] ||
          ""
      );
      setAvatarUrl(profile?.avatar || "");
      setBio(typeof meta.bio === "string" ? meta.bio : "");
      setWebsite(typeof meta.website === "string" ? meta.website : "");
      setGithubHandle(
        typeof meta.github_handle === "string" ? meta.github_handle : ""
      );
      setPreferredAgents(
        Array.isArray(meta.preferred_agents)
          ? meta.preferred_agents.filter((a): a is SupportedAgent =>
              (SUPPORTED_AGENTS as readonly string[]).includes(String(a))
            )
          : []
      );
      setMarketingOptIn(meta.marketing_opt_in !== false);
      setAvatarBroken(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [user, profile]);

  function togglePreferredAgent(agent: SupportedAgent) {
    setPreferredAgents((prev) =>
      prev.includes(agent) ? prev.filter((a) => a !== agent) : [...prev, agent]
    );
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;

    setProfileNotice(null);
    setProfileError(null);

    const trimmedName = displayName.trim();
    if (trimmedName.length < 2) {
      setProfileError("Display name must be at least 2 characters.");
      return;
    }

    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar && !/^https:\/\//i.test(trimmedAvatar)) {
      setProfileError("Avatar URL must start with https://");
      return;
    }

    const trimmedWebsite = website.trim();
    if (trimmedWebsite && !/^https?:\/\//i.test(trimmedWebsite)) {
      setProfileError("Website URL must start with http:// or https://");
      return;
    }

    setSavingProfile(true);
    try {
      const supabase = createClient();

      // 1. Update public profile fields (name & avatar)
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          name: trimmedName,
          avatar: trimmedAvatar || null,
        })
        .eq("id", user.id);

      if (dbError) {
        setProfileError(dbError.message);
        setSavingProfile(false);
        return;
      }

      // 2. Store customization metadata in Supabase Auth user_metadata
      const { error: metaError } = await supabase.auth.updateUser({
        data: {
          full_name: trimmedName,
          bio: bio.trim().slice(0, 220),
          website: trimmedWebsite,
          github_handle: githubHandle.trim().replace(/^@/, ""),
          preferred_agents: preferredAgents,
          marketing_opt_in: marketingOptIn,
        },
      });

      if (metaError) {
        setProfileError(metaError.message);
        setSavingProfile(false);
        return;
      }

      await refreshProfile();
      setProfileNotice("Account details saved.");
      window.setTimeout(() => setProfileNotice(null), 3000);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Could not save changes."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordNotice(null);
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(error.message);
        return;
      }
      setNewPassword("");
      setPasswordNotice("Password updated successfully.");
      window.setTimeout(() => setPasswordNotice(null), 3000);
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Could not update password."
      );
    } finally {
      setSavingPassword(false);
    }
  }

  const providerLabel = (() => {
    const raw =
      profile?.provider ||
      (typeof user?.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : "email");
    if (raw === "google") return "Google";
    if (raw === "github") return "GitHub";
    return "Email";
  })();

  if (loading) {
    return (
      <PageShell activePage="detail">
        <div className="mx-auto max-w-[780px] px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-[15px] text-muted">Loading settings…</p>
        </div>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell activePage="detail">
        <div className="mx-auto max-w-[520px] px-4 py-16 text-center sm:px-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-muted">
            <User size={22} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-[22px] font-semibold tracking-tight text-foreground">
            Sign in to customize your account
          </h1>
          <p className="mt-2 text-[15px] text-muted">
            Update your profile, choose your preferred AI agents, and manage
            your email and display preferences.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/auth?mode=signin&next=/settings"
              className="btn-primary inline-flex items-center px-5 py-2.5 text-[14px] font-medium"
            >
              Sign in
            </Link>
            <Link
              href="/auth?mode=signup&next=/settings"
              className="btn-secondary inline-flex items-center px-5 py-2.5 text-[14px] font-medium"
            >
              Create account
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const avatarInitial = (displayName || user.email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <PageShell activePage="detail">
      <div className="mx-auto max-w-[780px] space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <header>
          <h1 className="text-[24px] font-semibold tracking-tight text-foreground">
            Account settings
          </h1>
          <p className="mt-1 text-[15px] text-muted">
            Customize your profile details, preferred AI agents, and display
            options.
          </p>
        </header>

        {/* Profile customization */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="space-y-6 rounded-[14px] border border-border bg-surface/40 p-6"
        >
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10 text-[22px] font-semibold text-primary">
              {avatarUrl && !avatarBroken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName || "Profile avatar"}
                  onError={() => setAvatarBroken(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{avatarInitial}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-semibold text-foreground">
                {displayName || "Skills Gallery member"}
              </p>
              <p className="truncate text-[13.5px] text-muted">{user.email}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[12px] font-medium text-muted">
              <ShieldCheck
                size={13}
                strokeWidth={1.75}
                className="text-primary"
                aria-hidden="true"
              />
              <span>Signed in with {providerLabel}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="mb-1.5 block text-[12.5px] font-medium text-muted"
              >
                Display name
              </label>
              <input
                id="settings-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
              />
            </div>

            <div>
              <label
                htmlFor="settings-github"
                className="mb-1.5 block text-[12.5px] font-medium text-muted"
              >
                GitHub username
              </label>
              <input
                id="settings-github"
                type="text"
                value={githubHandle}
                onChange={(e) => setGithubHandle(e.target.value)}
                placeholder="octocat"
                className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-avatar"
                className="mb-1.5 block text-[12.5px] font-medium text-muted"
              >
                Avatar image URL
              </label>
              <input
                id="settings-avatar"
                type="url"
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  setAvatarBroken(false);
                }}
                placeholder="https://github.com/username.png"
                className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
              />
            </div>

            <div>
              <label
                htmlFor="settings-website"
                className="mb-1.5 block text-[12.5px] font-medium text-muted"
              >
                Website / Portfolio
              </label>
              <input
                id="settings-website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yoursite.com"
                className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-bio"
              className="mb-1.5 block text-[12.5px] font-medium text-muted"
            >
              Short bio
            </label>
            <textarea
              id="settings-bio"
              rows={3}
              maxLength={220}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What do you build with AI agents?"
              className="w-full resize-none rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
            />
            <p className="mt-1 text-right text-[11.5px] text-muted">
              {bio.length}/220
            </p>
          </div>

          {/* Preferred AI agents */}
          <div className="border-t border-border pt-5">
            <p className="text-[13px] font-medium text-foreground">
              Preferred AI agents
            </p>
            <p className="mt-0.5 text-[13px] text-muted">
              Select the tools you use most often.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUPPORTED_AGENTS.map((agent) => {
                const active = preferredAgents.includes(agent);
                return (
                  <button
                    key={agent}
                    type="button"
                    onClick={() => togglePreferredAgent(agent)}
                    aria-pressed={active}
                    className={`pressable inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium ${
                      active
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-background text-foreground/85 hover:bg-surface-hover"
                    }`}
                  >
                    <AgentIcon agent={agent} size={14} />
                    <span>{agent}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium text-foreground">
                  Show card details
                </p>
                <p className="text-[13px] text-muted">
                  Display skill title and metadata below gallery cards.
                </p>
              </div>
              <AnimatedToggle
                checked={showCardLabels}
                onChange={toggleCardLabels}
                label="Show card details"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium text-foreground">
                  Sound effects
                </p>
                <p className="text-[13px] text-muted">
                  Play subtle tactile sounds on clicks and menus.
                </p>
              </div>
              <AnimatedToggle
                checked={soundEnabled}
                onChange={toggleSound}
                label="Enable sound effects"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium text-foreground">
                  Product &amp; featured skill emails
                </p>
                <p className="text-[13px] text-muted">
                  Receive occasional updates about new curated skills.
                </p>
              </div>
              <AnimatedToggle
                checked={marketingOptIn}
                onChange={() => setMarketingOptIn((prev) => !prev)}
                label="Receive product emails"
              />
            </div>
          </div>

          {profileError && (
            <p role="alert" className="text-[13.5px] text-red-500">
              {profileError}
            </p>
          )}
          {profileNotice && (
            <p className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-emerald-600">
              <Check size={15} strokeWidth={2.25} aria-hidden="true" />
              <span>{profileNotice}</span>
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-border pt-5">
            <button
              type="submit"
              disabled={savingProfile}
              className="btn-primary inline-flex items-center gap-2 rounded-[10px] px-5 py-2 text-[14px] font-medium disabled:opacity-60"
            >
              {savingProfile && (
                <Loader2
                  size={15}
                  className="animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{savingProfile ? "Saving…" : "Save changes"}</span>
            </button>
          </div>
        </form>

        {/* Security / Password */}
        <form
          onSubmit={(e) => void handleUpdatePassword(e)}
          className="space-y-4 rounded-[14px] border border-border bg-surface/40 p-6"
        >
          <div>
            <h2 className="text-[16px] font-semibold text-foreground">
              Password &amp; security
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted">
              Set or update a password for direct email sign-in.
            </p>
          </div>

          <div className="max-w-[360px]">
            <label
              htmlFor="settings-password"
              className="mb-1.5 block text-[12.5px] font-medium text-muted"
            >
              New password
            </label>
            <input
              id="settings-password"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
            />
          </div>

          {passwordError && (
            <p role="alert" className="text-[13.5px] text-red-500">
              {passwordError}
            </p>
          )}
          {passwordNotice && (
            <p className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-emerald-600">
              <Check size={15} strokeWidth={2.25} aria-hidden="true" />
              <span>{passwordNotice}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => void signOut()}
              className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13.5px] font-medium"
            >
              <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Sign out</span>
            </button>

            <button
              type="submit"
              disabled={savingPassword || newPassword.length < 8}
              className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13.5px] font-medium disabled:opacity-60"
            >
              {savingPassword ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </div>
    </PageShell>
  );
}
