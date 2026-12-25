"use client";

import {
  Code2,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  MailCheck,
  Megaphone,
  Palette,
  PenLine,
  Search,
  Sparkles,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  isDisposableEmail,
  isValidEmailFormat,
} from "@/lib/disposable-emails";
import { AgentIcon } from "@/components/AgentIcon";
import {
  TURNSTILE_SITE_KEY,
  TurnstileWidget,
} from "@/components/TurnstileWidget";
import type { SupportedAgent } from "@/lib/agents";
import type { SkillCategory } from "@/types/database";

type AuthMode = "signup" | "signin";

/** Reuse the exact 2x2 masonry logo icon from Sidebar.tsx. */
function LogoMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <rect x="2" y="2" width="7" height="9" rx="2" />
      <rect x="11" y="2" width="7" height="5" rx="2" opacity="0.45" />
      <rect x="11" y="9" width="7" height="9" rx="2" />
      <rect x="2" y="13" width="7" height="5" rx="2" opacity="0.45" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
      />
    </svg>
  );
}

const CATEGORY_META: Record<
  SkillCategory,
  { icon: LucideIcon; accent: string }
> = {
  Writing: { icon: PenLine, accent: "text-sky-300 bg-sky-400/15" },
  Coding: { icon: Code2, accent: "text-indigo-300 bg-indigo-400/15" },
  Design: { icon: Palette, accent: "text-violet-300 bg-violet-400/15" },
  "Video Editing": { icon: Film, accent: "text-rose-300 bg-rose-400/15" },
  "Image Editing": { icon: ImageIcon, accent: "text-amber-300 bg-amber-400/15" },
  Research: { icon: Search, accent: "text-cyan-300 bg-cyan-400/15" },
  Marketing: { icon: Megaphone, accent: "text-blue-300 bg-blue-400/15" },
  Productivity: { icon: Zap, accent: "text-emerald-300 bg-emerald-400/15" },
};

interface ShowcaseItem {
  title: string;
  slug: string;
  category: SkillCategory;
  author: string;
  summary: string;
  agents: SupportedAgent[];
}

const SHOWCASE_COL_A: ShowcaseItem[] = [
  {
    title: "Frontend Design",
    slug: "frontend-design",
    category: "Design",
    author: "anthropics",
    summary: "Craft distinctive, non-generic web interfaces with clear type and layout.",
    agents: ["Claude Code", "Cursor", "Codex"],
  },
  {
    title: "Code Reviewer",
    slug: "code-reviewer",
    category: "Coding",
    author: "vercel",
    summary: "Catch bugs, edge cases, and regressions before every pull request.",
    agents: ["Claude Code", "GitHub Copilot", "Cursor"],
  },
  {
    title: "SEO Audit",
    slug: "seo-audit",
    category: "Marketing",
    author: "coreyhaines",
    summary: "Audit crawlability, meta tags, structure, and keyword gaps fast.",
    agents: ["Claude Code", "Codex", "Gemini CLI"],
  },
  {
    title: "Deep Research",
    slug: "deep-research",
    category: "Research",
    author: "openai",
    summary: "Synthesize sources, compare tradeoffs, and cite key findings clearly.",
    agents: ["Codex", "Claude Code", "Gemini CLI"],
  },
];

const SHOWCASE_COL_B: ShowcaseItem[] = [
  {
    title: "Taste Copywriting",
    slug: "taste-copywriting",
    category: "Writing",
    author: "leonxlnx",
    summary: "Write crisp, natural UI and product copy without robotic filler.",
    agents: ["Claude Code", "Cursor"],
  },
  {
    title: "Fix Layout Shift",
    slug: "fix-layout-shift",
    category: "Coding",
    author: "emilkowalski",
    summary: "Track down CLS jumps across load and interactions and fix root causes.",
    agents: ["Claude Code", "Cursor", "Codex"],
  },
  {
    title: "Release Workflows",
    slug: "release-workflows",
    category: "Productivity",
    author: "github",
    summary: "Automate changelogs, checks, and clean tagged releases effortlessly.",
    agents: ["GitHub Copilot", "Claude Code"],
  },
  {
    title: "Design Systems",
    slug: "design-systems",
    category: "Design",
    author: "pbakaus",
    summary: "Standardize tokens, spacing, contrast, and reusable component specs.",
    agents: ["Claude Code", "Cursor", "Gemini CLI"],
  },
];

function ShowcaseColumn({
  items,
  slow = false,
}: {
  items: ShowcaseItem[];
  slow?: boolean;
}) {
  const doubled = [...items, ...items];
  return (
    <div
      className={`flex flex-col gap-3.5 ${slow ? "auth-marquee-track-slow" : "auth-marquee-track"}`}
    >
      {doubled.map((item, idx) => {
        const meta = CATEGORY_META[item.category];
        const Icon = meta.icon;
        return (
          <div
            key={`${item.slug}-${idx}`}
            className="rounded-[14px] border border-white/[0.08] bg-white/[0.045] p-4 backdrop-blur-md transition-colors hover:border-white/[0.16] hover:bg-white/[0.07]"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.accent}`}
              >
                <Icon size={12} strokeWidth={1.75} aria-hidden="true" />
                <span>{item.category}</span>
              </span>
              <span className="truncate text-[11px] text-white/45">
                @{item.author}
              </span>
            </div>

            <p className="mt-3 text-[15px] font-semibold tracking-tight text-white">
              {item.title}
            </p>
            <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-white/60">
              {item.summary}
            </p>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.07] pt-2.5">
              <span className="text-[11px] font-medium text-white/45">
                SKILL.md
              </span>
              <div className="flex items-center gap-1.5 text-white/75">
                {item.agents.map((agent) => (
                  <span key={agent} className="inline-flex">
                    <AgentIcon agent={agent} size={13} />
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AuthPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: AuthMode =
    searchParams.get("mode") === "signin" ? "signin" : "signup";
  const nextPath = searchParams.get("next") || "/";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [optOutUpdates, setOptOutUpdates] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<
    "google" | "github" | "email" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  const emailTrimmed = email.trim().toLowerCase();
  const showTempWarning =
    mode === "signup" &&
    emailTrimmed.includes("@") &&
    isDisposableEmail(emailTrimmed);

  async function handleOAuth(provider: "google" | "github") {
    setError(null);
    setLoadingProvider(provider);

    try {
      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", nextPath);

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setLoadingProvider(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start sign-in."
      );
      setLoadingProvider(null);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setConfirmationSent(false);

    if (!isValidEmailFormat(emailTrimmed)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (mode === "signup" && isDisposableEmail(emailTrimmed)) {
      setError(
        "Temporary or disposable email addresses aren't allowed. Please use a permanent email."
      );
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError("Please complete the security check first.");
      return;
    }

    setLoadingProvider("email");

    try {
      const supabase = createClient();

      if (mode === "signup") {
        // Server-side disposable domain + DNS MX verification before creating account
        const checkRes = await fetch("/api/auth/check-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailTrimmed }),
        });
        const checkData = (await checkRes.json().catch(() => null)) as {
          ok?: boolean;
          reason?: string;
        } | null;

        if (!checkRes.ok || checkData?.ok === false) {
          setError(
            checkData?.reason ||
              "Please use a valid, permanent email address."
          );
          setLoadingProvider(null);
          return;
        }

        const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        callbackUrl.searchParams.set("next", nextPath);

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: emailTrimmed,
          password,
          options: {
            emailRedirectTo: callbackUrl.toString(),
            ...(captchaToken ? { captchaToken } : {}),
            data: {
              full_name: fullName || emailTrimmed.split("@")[0],
              marketing_opt_in: !optOutUpdates,
            },
          },
        });

        setCaptchaToken("");
        setCaptchaResetKey((k) => k + 1);

        if (signUpError) {
          setError(signUpError.message);
          setLoadingProvider(null);
          return;
        }

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setConfirmationSent(true);
        setLoadingProvider(null);
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: emailTrimmed,
        password,
        options: {
          ...(captchaToken ? { captchaToken } : {}),
        },
      });

      setCaptchaToken("");
      setCaptchaResetKey((k) => k + 1);

      if (signInError) {
        setError(signInError.message);
        setLoadingProvider(null);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setCaptchaToken("");
      setCaptchaResetKey((k) => k + 1);
      setError(
        err instanceof Error ? err.message : "Authentication failed."
      );
      setLoadingProvider(null);
    }
  }

  return (
    <div className="relative grid min-h-screen grid-cols-1 bg-background lg:h-screen lg:grid-cols-2 lg:overflow-hidden">
      {/* Top-right close button to return to homepage */}
      <Link
        href="/"
        aria-label="Close and return to homepage"
        className="pressable fixed top-5 right-5 z-30 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface/90 text-foreground backdrop-blur-md hover:bg-surface-hover lg:border-white/15 lg:bg-white/10 lg:text-white lg:hover:bg-white/20"
      >
        <X size={18} strokeWidth={1.75} aria-hidden="true" />
      </Link>

      {/* Left panel: OAuth + Email Sign up / Sign in */}
      <div className="flex flex-col justify-between px-6 py-7 sm:px-12 lg:h-screen lg:overflow-y-auto lg:px-14 lg:py-8">
        <div>
          <Link
            href="/"
            className="pressable inline-flex items-center gap-2.5 text-[15px] font-medium tracking-tight text-foreground"
          >
            <LogoMark />
            <span>Skills Gallery</span>
          </Link>
        </div>

        <div className="mx-auto my-6 w-full max-w-[400px]">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[28px] font-semibold tracking-tight text-foreground">
              {mode === "signup" ? "Create an account" : "Welcome back"}
            </h1>
          </div>
          <p className="mt-1.5 text-[14.5px] text-muted">
            {mode === "signup"
              ? "Save, like, and submit reusable AI skills."
              : "Sign in to access your saved library and settings."}
          </p>

          {/* Compact mode switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-6 grid grid-cols-2 rounded-[10px] border border-border bg-surface p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setError(null);
                setConfirmationSent(false);
              }}
              className={`pressable rounded-[7px] py-1.5 text-[13.5px] font-medium ${
                mode === "signup"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={() => {
                setMode("signin");
                setError(null);
                setConfirmationSent(false);
              }}
              className={`pressable rounded-[7px] py-1.5 text-[13.5px] font-medium ${
                mode === "signin"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Sign in
            </button>
          </div>

          {/* OAuth buttons */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={loadingProvider !== null}
              onClick={() => void handleOAuth("google")}
              className="btn-secondary flex w-full items-center justify-center gap-2 px-3 py-2.5 text-[13.5px] font-medium disabled:opacity-60"
            >
              <GoogleIcon />
              <span>
                {loadingProvider === "google" ? "Connecting…" : "Google"}
              </span>
            </button>

            <button
              type="button"
              disabled={loadingProvider !== null}
              onClick={() => void handleOAuth("github")}
              className="btn-secondary flex w-full items-center justify-center gap-2 px-3 py-2.5 text-[13.5px] font-medium disabled:opacity-60"
            >
              <GitHubIcon />
              <span>
                {loadingProvider === "github" ? "Connecting…" : "GitHub"}
              </span>
            </button>
          </div>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-wider text-muted uppercase">
              or
            </span>
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>

          {confirmationSent ? (
            <div className="rounded-[12px] border border-primary/25 bg-primary/5 p-5 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
                <MailCheck size={20} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-[16px] font-semibold text-foreground">
                Check your email
              </h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                We sent a verification link to{" "}
                <strong className="text-foreground">{emailTrimmed}</strong>.
                Confirm your inbox to finish creating your account.
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
              {mode === "signup" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-first-name"
                      className="mb-1.5 block text-[12.5px] font-medium text-muted"
                    >
                      First name
                    </label>
                    <input
                      id="auth-first-name"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      autoComplete="given-name"
                      placeholder="Luke"
                      className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2.5 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-last-name"
                      className="mb-1.5 block text-[12.5px] font-medium text-muted"
                    >
                      Last name
                    </label>
                    <input
                      id="auth-last-name"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      autoComplete="family-name"
                      placeholder="Dalton"
                      className="w-full rounded-[10px] border border-border bg-background px-3.5 py-2.5 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-[12.5px] font-medium text-muted"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@company.com"
                  aria-invalid={showTempWarning}
                  className={`w-full rounded-[10px] border bg-background px-3.5 py-2.5 text-[14.5px] text-foreground placeholder:text-muted/60 focus:outline-2 focus:outline-offset-0 ${
                    showTempWarning
                      ? "border-red-500 focus:border-red-500 focus:outline-red-500/20"
                      : "border-border focus:border-primary focus:outline-primary/25"
                  }`}
                />
                {showTempWarning && (
                  <p className="mt-1.5 text-[12.5px] text-red-500">
                    Temporary email domains aren&apos;t allowed. Use a permanent
                    address.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-[12.5px] font-medium text-muted"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    placeholder="At least 8 characters"
                    className="w-full rounded-[10px] border border-border bg-background py-2.5 pr-10 pl-3.5 text-[14.5px] text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted hover:text-foreground"
                  >
                    {showPassword ? (
                      <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {mode === "signup" && (
                <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-muted">
                  <input
                    type="checkbox"
                    checked={optOutUpdates}
                    onChange={(e) => setOptOutUpdates(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                  />
                  <span>
                    I don&apos;t want to receive emails about Skills Gallery
                    updates and featured skills.
                  </span>
                </label>
              )}

              <TurnstileWidget
                onVerify={setCaptchaToken}
                onExpire={() => setCaptchaToken("")}
                onError={() => setCaptchaToken("")}
                resetKey={captchaResetKey}
              />

              {error && (
                <p
                  role="alert"
                  className="rounded-[8px] border border-red-500/25 bg-red-500/5 px-3 py-2 text-[13px] text-red-500"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  loadingProvider !== null ||
                  showTempWarning ||
                  (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)
                }
                className="btn-primary flex w-full items-center justify-center rounded-[10px] px-4 py-2.5 text-[14.5px] font-medium disabled:opacity-60"
              >
                {loadingProvider === "email"
                  ? mode === "signup"
                    ? "Creating account…"
                    : "Signing in…"
                  : mode === "signup"
                    ? "Create account"
                    : "Sign in"}
              </button>
            </form>
          )}

          <p className="mt-5 text-[12.5px] leading-relaxed text-muted">
            By continuing, you agree to our{" "}
            <Link
              href="/terms"
              className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <p className="text-[12px] text-muted">
          Same email across Google, GitHub, and email links automatically.
        </p>
      </div>

      {/* Right panel: Sleek dark glass showcase + smooth vertical marquee */}
      <div className="relative hidden overflow-hidden border-l border-white/[0.06] bg-[#080c1c] lg:flex lg:h-screen lg:flex-col">
        {/* Soft electric-blue ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 75% 55% at 50% 60%, rgba(59, 70, 242, 0.28) 0%, rgba(15, 23, 72, 0.16) 50%, transparent 80%)",
          }}
        />

        <div className="relative z-10 shrink-0 px-12 pt-11 pr-16 pb-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[12px] font-medium text-white/85 backdrop-blur-xs">
            <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>1,600+ curated AI skills</span>
          </div>
          <h2 className="mt-4 max-w-[440px] text-[27px] leading-snug font-semibold tracking-tight text-white">
            Discover, test, and reuse proven AI skills.
          </h2>
          <p className="mt-2 max-w-[430px] text-[14.5px] leading-relaxed text-white/60">
            Browse curated SKILL.md workflows and prompts built for Claude Code,
            Codex, Cursor, Gemini CLI, and more.
          </p>
        </div>

        {/* Auto-scrolling vertical cards with fade-in bottom / fade-out top */}
        <div
          aria-hidden="true"
          className="auth-marquee-mask relative z-10 mx-10 mt-3 min-h-0 flex-1 overflow-hidden"
        >
          <div className="grid grid-cols-2 gap-3.5 pt-4">
            <ShowcaseColumn items={SHOWCASE_COL_A} />
            <div className="pt-10">
              <ShowcaseColumn items={SHOWCASE_COL_B} slow />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
