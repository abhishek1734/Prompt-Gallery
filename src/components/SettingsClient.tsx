"use client";

import {
  Camera,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useSettings } from "@/components/SettingsProvider";
import { PageShell } from "@/components/PageShell";
import { AnimatedToggle } from "@/components/reactbits/AnimatedToggle";
import { AgentIcon } from "@/components/AgentIcon";
import { SUPPORTED_AGENTS, type SupportedAgent } from "@/lib/agents";
import { createClient } from "@/lib/supabase/client";
import { SettingsSkeleton } from "@/components/Skeletons";
import { AvatarEditorModal } from "@/components/AvatarEditorModal";
import {
  TURNSTILE_SITE_KEY,
  TurnstileWidget,
} from "@/components/TurnstileWidget";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function SettingsClient() {
  const { user, profile, loading, refreshProfile, signOut } = useAuth();
  const { showCardLabels, toggleCardLabels, soundEnabled, toggleSound } =
    useSettings();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [githubHandle, setGithubHandle] = useState("");
  const [preferredAgents, setPreferredAgents] = useState<SupportedAgent[]>([]);
  const [marketingOptIn, setMarketingOptIn] = useState(true);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  // Email OTP verified password flow
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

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

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  function togglePreferredAgent(agent: SupportedAgent) {
    setPreferredAgents((prev) =>
      prev.includes(agent) ? prev.filter((a) => a !== agent) : [...prev, agent]
    );
  }

  function handleAvatarSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    setProfileNotice(null);
    setProfileError(null);

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setProfileError("Please upload a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileError("Profile image must be 2 MB or smaller.");
      return;
    }

    setPendingAvatarFile(file);
  }

  async function handleSaveEditedAvatar(blob: Blob) {
    if (!user) return;

    setProfileNotice(null);
    setProfileError(null);
    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      const contentType = blob.type || "image/webp";
      const ext = contentType === "image/png" ? "png" : "webp";
      const filePath = `${user.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("skill-previews")
        .upload(filePath, blob, {
          cacheControl: "3600",
          upsert: true,
          contentType,
        });

      if (uploadError) {
        setProfileError(uploadError.message);
        return;
      }

      const { data: publicData } = supabase.storage
        .from("skill-previews")
        .getPublicUrl(filePath);

      const publicUrl = publicData.publicUrl;
      const { error: dbError } = await supabase
        .from("profiles")
        .update({ avatar: publicUrl })
        .eq("id", user.id);

      if (dbError) {
        setProfileError(dbError.message);
        return;
      }

      setAvatarUrl(publicUrl);
      setAvatarBroken(false);
      setPendingAvatarFile(null);
      await refreshProfile();
      setProfileNotice("Profile photo updated.");
      window.setTimeout(() => setProfileNotice(null), 3000);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Could not upload profile image."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!user) return;
    setProfileNotice(null);
    setProfileError(null);
    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ avatar: null })
        .eq("id", user.id);
      if (error) {
        setProfileError(error.message);
        return;
      }
      setAvatarUrl("");
      setAvatarBroken(false);
      await refreshProfile();
      setProfileNotice("Profile photo removed.");
      window.setTimeout(() => setProfileNotice(null), 3000);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Could not remove photo."
      );
    } finally {
      setUploadingAvatar(false);
    }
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

  async function handleSendPasswordOtp() {
    if (!user?.email) {
      setPasswordError("No verified email found on this account.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setPasswordError("Please complete the security check first.");
      return;
    }

    setPasswordNotice(null);
    setPasswordError(null);
    setSendingOtp(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: user.email,
        options: {
          shouldCreateUser: false,
          ...(captchaToken ? { captchaToken } : {}),
        },
      });
      if (error) {
        setPasswordError(error.message);
        return;
      }
      setOtpSent(true);
      setOtpCooldown(60);
      setPasswordNotice(`Verification code sent to ${user.email}.`);
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Could not send verification code."
      );
    } finally {
      setCaptchaToken("");
      setCaptchaResetKey((k) => k + 1);
      setSendingOtp(false);
    }
  }

  async function handleVerifyAndUpdatePassword(e: FormEvent) {
    e.preventDefault();
    if (!user?.email) return;

    setPasswordNotice(null);
    setPasswordError(null);

    const token = otpCode.trim();
    if (token.length < 6) {
      setPasswordError("Enter the 6-digit verification code from your email.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();

      // 1. Verify email OTP before allowing any password creation/reset
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: user.email,
        token,
        type: "email",
      });

      if (verifyError) {
        setPasswordError(
          verifyError.message || "Invalid or expired verification code."
        );
        return;
      }

      // 2. Update password only after email OTP succeeds
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setPasswordError(updateError.message);
        return;
      }

      setOtpCode("");
      setNewPassword("");
      setConfirmPassword("");
      setOtpSent(false);
      setPasswordNotice("Email verified and password updated.");
      window.setTimeout(() => setPasswordNotice(null), 4000);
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
        <SettingsSkeleton />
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
            Update your profile photo, preferred AI agents, preferences, and
            security settings in one place.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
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
      <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Compact single-page header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-foreground sm:text-[24px]">
              Account settings
            </h1>
            <p className="mt-0.5 text-[14px] text-muted sm:text-[15px]">
              Manage your profile, preferences, and security in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[12px] font-medium text-muted">
              <ShieldCheck
                size={13}
                strokeWidth={1.75}
                className="text-primary"
                aria-hidden="true"
              />
              <span>Signed in with {providerLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium"
            >
              <LogOut size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        {/* Single-page balanced two-column grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Profile details & preferred AI agents */}
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="flex flex-col justify-between space-y-5 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6 lg:col-span-7"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-foreground">
                  Profile
                </h2>
                <span className="truncate text-[12.5px] text-muted">
                  {user.email}
                </span>
              </div>

              {/* Avatar upload + preview */}
              <div className="flex flex-col gap-4 rounded-[12px] border border-border/70 bg-background/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={avatarUrl ? "Change profile photo" : "Upload profile photo"}
                    className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10 text-[22px] font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                  >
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
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                    >
                      <Camera size={16} strokeWidth={1.75} />
                    </span>
                  </button>

                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-foreground">
                      Profile photo
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      PNG, JPG, or WebP up to 2 MB.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-secondary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-medium disabled:opacity-60"
                  >
                    {uploadingAvatar ? (
                      <Loader2
                        size={13}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Upload size={13} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>
                      {uploadingAvatar
                        ? "Uploading…"
                        : avatarUrl
                          ? "Change photo"
                          : "Upload photo"}
                    </span>
                  </button>

                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => void handleRemoveAvatar()}
                      className="pressable inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-background px-3 text-[12.5px] font-medium text-muted hover:border-red-500/35 hover:bg-red-500/5 hover:text-red-500 disabled:opacity-50"
                    >
                      <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-name"
                    className="mb-1 block text-[12px] font-medium text-muted"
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
                    className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-github"
                    className="mb-1 block text-[12px] font-medium text-muted"
                  >
                    GitHub username
                  </label>
                  <input
                    id="settings-github"
                    type="text"
                    value={githubHandle}
                    onChange={(e) => setGithubHandle(e.target.value)}
                    placeholder="octocat"
                    className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="settings-website"
                    className="mb-1 block text-[12px] font-medium text-muted"
                  >
                    Website / Portfolio
                  </label>
                  <input
                    id="settings-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yoursite.com"
                    className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="settings-bio"
                      className="text-[12px] font-medium text-muted"
                    >
                      Short bio
                    </label>
                    <span className="text-[11px] tabular-nums text-muted">
                      {bio.length}/220
                    </span>
                  </div>
                  <textarea
                    id="settings-bio"
                    rows={2}
                    maxLength={220}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="What do you build with AI agents?"
                    className="w-full resize-none rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                  />
                </div>
              </div>

              {/* Preferred AI agents */}
              <div className="border-t border-border/70 pt-4">
                <p className="text-[12.5px] font-medium text-foreground">
                  Preferred AI agents
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {SUPPORTED_AGENTS.map((agent) => {
                    const active = preferredAgents.includes(agent);
                    return (
                      <button
                        key={agent}
                        type="button"
                        onClick={() => togglePreferredAgent(agent)}
                        aria-pressed={active}
                        className={`pressable inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] font-medium ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-background text-foreground/85 hover:bg-surface-hover"
                        }`}
                      >
                        <AgentIcon agent={agent} size={13} />
                        <span>{agent}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
              <div className="min-h-[20px]">
                {profileError && (
                  <p role="alert" className="text-[13px] text-red-500">
                    {profileError}
                  </p>
                )}
                {profileNotice && (
                  <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-600">
                    <Check size={14} strokeWidth={2.25} aria-hidden="true" />
                    <span>{profileNotice}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="btn-primary inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-[13.5px] font-medium disabled:opacity-60"
              >
                {savingProfile && (
                  <Loader2
                    size={14}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{savingProfile ? "Saving…" : "Save changes"}</span>
              </button>
            </div>
          </form>

          {/* RIGHT: Preferences + Email OTP Password Security */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            {/* Preferences */}
            <section className="space-y-3.5 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6">
              <h2 className="text-[15px] font-semibold text-foreground">
                Preferences
              </h2>

              <div className="divide-y divide-border/70">
                <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-foreground">
                      Card details
                    </p>
                    <p className="text-[12.5px] text-muted">
                      Show text below gallery cards
                    </p>
                  </div>
                  <AnimatedToggle
                    checked={showCardLabels}
                    onChange={toggleCardLabels}
                    label="Show card details"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-foreground">
                      Sound effects
                    </p>
                    <p className="text-[12.5px] text-muted">
                      Subtle click &amp; menu audio
                    </p>
                  </div>
                  <AnimatedToggle
                    checked={soundEnabled}
                    onChange={toggleSound}
                    label="Enable sound effects"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 py-2.5 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-foreground">
                      Product emails
                    </p>
                    <p className="text-[12.5px] text-muted">
                      Updates on new curated skills
                    </p>
                  </div>
                  <AnimatedToggle
                    checked={marketingOptIn}
                    onChange={() => setMarketingOptIn((prev) => !prev)}
                    label="Receive product emails"
                  />
                </div>
              </div>
            </section>

            {/* Password & Security (Email OTP verified) */}
            <section className="space-y-4 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
                    <KeyRound
                      size={15}
                      strokeWidth={1.75}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <span>Password &amp; security</span>
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    Verify your email with a one-time code before creating,
                    changing, or resetting your password.
                  </p>
                </div>
              </div>

              {!otpSent ? (
                <div className="space-y-3 rounded-[12px] border border-border/70 bg-background/60 p-4">
                  <div className="flex items-center gap-2 text-[13px] text-foreground/90">
                    <MailCheck
                      size={15}
                      strokeWidth={1.75}
                      className="shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate">{user.email}</span>
                  </div>
                  <TurnstileWidget
                    onVerify={setCaptchaToken}
                    onExpire={() => setCaptchaToken("")}
                    onError={() => setCaptchaToken("")}
                    resetKey={captchaResetKey}
                  />
                  <button
                    type="button"
                    disabled={
                      sendingOtp || (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)
                    }
                    onClick={() => void handleSendPasswordOtp()}
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-[13.5px] font-medium disabled:opacity-60"
                  >
                    {sendingOtp && (
                      <Loader2
                        size={14}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {sendingOtp
                        ? "Sending code…"
                        : "Send email verification code"}
                    </span>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleVerifyAndUpdatePassword(e)}
                  className="space-y-3"
                >
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label
                        htmlFor="settings-otp"
                        className="text-[12px] font-medium text-muted"
                      >
                        Email OTP code
                      </label>
                      <button
                        type="button"
                        disabled={
                          otpCooldown > 0 ||
                          sendingOtp ||
                          (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)
                        }
                        onClick={() => void handleSendPasswordOtp()}
                        className="text-[11.5px] font-medium text-primary hover:underline disabled:text-muted disabled:no-underline"
                      >
                        {otpCooldown > 0
                          ? `Resend in ${otpCooldown}s`
                          : "Resend code"}
                      </button>
                    </div>
                    {otpCooldown === 0 && (
                      <div className="mb-2">
                        <TurnstileWidget
                          onVerify={setCaptchaToken}
                          onExpire={() => setCaptchaToken("")}
                          onError={() => setCaptchaToken("")}
                          resetKey={captchaResetKey}
                        />
                      </div>
                    )}
                    <input
                      id="settings-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={8}
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/\s+/g, ""))
                      }
                      placeholder="Enter 6-digit code"
                      className="w-full rounded-[10px] border border-border bg-background px-3 py-2 font-mono text-[14px] tracking-[0.18em] text-foreground placeholder:font-sans placeholder:tracking-normal placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-password"
                      className="mb-1 block text-[12px] font-medium text-muted"
                    >
                      New password
                    </label>
                    <div className="relative">
                      <input
                        id="settings-password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        autoComplete="new-password"
                        className="w-full rounded-[10px] border border-border bg-background py-2 pr-10 pl-3 text-[14px] text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted hover:text-foreground"
                      >
                        {showPassword ? (
                          <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <EyeOff
                            size={15}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-confirm-password"
                      className="mb-1 block text-[12px] font-medium text-muted"
                    >
                      Confirm password
                    </label>
                    <input
                      id="settings-confirm-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-muted/60 focus:border-foreground/30 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-[13.5px] font-medium disabled:opacity-60"
                  >
                    {savingPassword && (
                      <Loader2
                        size={14}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {savingPassword
                        ? "Verifying…"
                        : "Verify code & update password"}
                    </span>
                  </button>
                </form>
              )}

              {passwordError && (
                <p role="alert" className="text-[13px] text-red-500">
                  {passwordError}
                </p>
              )}
              {passwordNotice && (
                <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-600">
                  <Check size={14} strokeWidth={2.25} aria-hidden="true" />
                  <span>{passwordNotice}</span>
                </p>
              )}
            </section>
          </div>
        </div>
      </div>

      <AvatarEditorModal
        open={Boolean(pendingAvatarFile)}
        file={pendingAvatarFile}
        saving={uploadingAvatar}
        onClose={() => {
          if (!uploadingAvatar) setPendingAvatarFile(null);
        }}
        onSave={handleSaveEditedAvatar}
      />
    </PageShell>
  );
}
