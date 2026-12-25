"use client";

import { AlertCircle, MailCheck, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  isDisposableEmail,
  isValidEmailFormat,
} from "@/lib/disposable-emails";
import { formatAuthError, validatePassword } from "@/lib/password-validation";
import { AgentIcon } from "@/components/AgentIcon";
import { PasswordField } from "@/components/PasswordField";
import { DriftWall, type DriftWallItem } from "@/components/DriftWall";
import { SkillCoverArt } from "@/components/SkillCoverArt";
import {
  TURNSTILE_SITE_KEY,
  TurnstileWidget,
} from "@/components/TurnstileWidget";
import type { SupportedAgent } from "@/lib/agents";
import type { SkillCategory } from "@/types/database";

export interface ShowcaseSkill {
  id: string;
  title: string;
  slug: string;
  category: SkillCategory;
  authorName?: string;
}

type AuthMode = "signup" | "signin";

/** Reuse the exact 2x2 masonry logo icon from Sidebar.tsx. */
function LogoMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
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
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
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
      width="17"
      height="17"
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

const FEATURED_AGENTS: SupportedAgent[] = [
  "Claude Code",
  "Codex",
  "Cursor",
  "Gemini CLI",
];

const FALLBACK_SHOWCASE_SKILLS: ShowcaseSkill[] = [
  { id: "fb-1", title: "Impeccable", slug: "impeccable", category: "Design" },
  { id: "fb-2", title: "Next Dev Loop", slug: "next-dev-loop", category: "Coding" },
  { id: "fb-3", title: "Hyperframes", slug: "hyperframes", category: "Video Editing" },
  { id: "fb-4", title: "Thumbnail Design", slug: "youtube-thumbnail-design", category: "Image Editing" },
  { id: "fb-5", title: "Anysearch", slug: "anysearch", category: "Research" },
  { id: "fb-6", title: "Eas Workflows", slug: "eas-workflows", category: "Coding" },
  { id: "fb-7", title: "Copywriting", slug: "copywriting", category: "Writing" },
  { id: "fb-8", title: "Design System", slug: "design-system", category: "Design" },
  { id: "fb-9", title: "Launch Video", slug: "launch-video", category: "Marketing" },
  { id: "fb-10", title: "Code Review", slug: "code-review", category: "Coding" },
  { id: "fb-11", title: "Hypit", slug: "hypit", category: "Productivity" },
  { id: "fb-12", title: "Banner Design", slug: "banner-design", category: "Design" },
  { id: "fb-13", title: "Remotion Cuts", slug: "remotion-cuts", category: "Video Editing" },
  { id: "fb-14", title: "Frontend Polish", slug: "frontend-polish", category: "Design" },
  { id: "fb-15", title: "Deep Research", slug: "deep-research", category: "Research" },
];

export function AuthPageClient({
  showcaseSkills,
}: {
  showcaseSkills?: ShowcaseSkill[];
} = {}) {
  const driftItems = useMemo<DriftWallItem[]>(() => {
    const source =
      showcaseSkills && showcaseSkills.length >= 6
        ? showcaseSkills
        : FALLBACK_SHOWCASE_SKILLS;
    return source.map((skill) => ({
      id: skill.id,
      title: skill.title,
      content: (
        <SkillCoverArt
          title={skill.title}
          slug={skill.slug}
          category={skill.category}
          authorName={skill.authorName}
          size="card"
        />
      ),
    }));
  }, [showcaseSkills]);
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
        setError(formatAuthError(oauthError.message, "signin"));
        setLoadingProvider(null);
      }
    } catch (err) {
      setError(
        formatAuthError(
          err instanceof Error ? err.message : "Could not start sign-in.",
          "signin"
        )
      );
      setLoadingProvider(null);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isValidEmailFormat(emailTrimmed)) {
      setError(
        "Please enter a valid email address (for example, name@domain.com)."
      );
      return;
    }

    if (mode === "signup" && isDisposableEmail(emailTrimmed)) {
      setError(
        "Temporary or disposable email addresses are not allowed. Please use a permanent email."
      );
      return;
    }

    if (mode === "signup") {
      const strength = validatePassword(password);
      if (!strength.isValid) {
        setError(
          strength.suggestions[0] ||
            "Password must meet all listed requirements."
        );
        return;
      }
    } else if (!password) {
      setError("Please enter your password.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError("Please complete the Cloudflare security check first.");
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
          setError(formatAuthError(signUpError.message, "signup"));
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
        setError(formatAuthError(signInError.message, "signin"));
        setLoadingProvider(null);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setCaptchaToken("");
      setCaptchaResetKey((k) => k + 1);
      setError(
        formatAuthError(
          err instanceof Error ? err.message : "Authentication failed.",
          mode
        )
      );
      setLoadingProvider(null);
    }
  }

  return (
    <div className="relative grid min-h-screen grid-cols-1 bg-background lg:grid-cols-2">
      {/* Top-right close button to return to homepage */}
      <Link
        href="/"
        aria-label="Close and return to homepage"
        className="pressable fixed top-5 right-5 z-30 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/90 text-foreground backdrop-blur-md transition-colors hover:bg-surface"
      >
        <X size={18} strokeWidth={1.75} aria-hidden="true" />
      </Link>

      {/* LEFT PANEL: Framed DriftWall showcase with our theme-reactive skill cards */}
      <aside className="hidden p-4 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="relative flex w-full flex-col justify-between overflow-hidden rounded-[22px] border border-border/60 bg-surface p-9">
          {/* Interactive 3D DriftWall of real theme-reactive SkillCoverArt cards */}
          <div className="absolute inset-0">
            <DriftWall
              items={driftItems}
              columns={4}
              tileWidth={210}
              tileHeight={132}
              gap={16}
              radius={14}
              tilt={14}
              turn={-12}
              perspective={1200}
              depth={90}
              speed={32}
              direction="up"
              variance={0.42}
              parallax={0.55}
              lift={56}
              fade={0.55}
              dim={0.82}
              overlayColor="var(--background)"
            />
          </div>

          {/* Subtle top & bottom theme-aware fade scrims so copy stays crisp */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-surface via-surface/75 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-surface via-surface/90 to-transparent"
          />

          {/* Top-left brand mark */}
          <Link
            href="/"
            className="relative z-10 inline-flex w-fit items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground"
          >
            <LogoMark size={18} />
            <span>Skills Gallery</span>
          </Link>

          {/* Bottom editorial copy + translucent summary strip */}
          <div className="relative z-10 space-y-5">
            <div className="max-w-[440px]">
              <h2 className="text-[24px] leading-[1.2] font-semibold tracking-[-0.025em] text-foreground">
                Find proven AI skills, all in one place
              </h2>
              <ul className="mt-2.5 space-y-1 text-[13.5px] leading-relaxed text-foreground/70">
                <li>Every skill links straight to its original GitHub source.</li>
                <li>Clear compatibility badges for 7 major AI agents.</li>
                <li>Fresh daily sync with clean, readable README previews.</li>
              </ul>
            </div>

            <div className="flex items-center gap-3.5 rounded-[14px] border border-border/80 bg-background/75 px-4 py-3 backdrop-blur-md">
              <div className="flex shrink-0 items-center -space-x-2">
                {FEATURED_AGENTS.map((agent) => (
                  <span
                    key={agent}
                    title={agent}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-background text-foreground shadow-xs"
                  >
                    <AgentIcon agent={agent} size={15} />
                  </span>
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-foreground tabular-nums">
                  1,600+ curated skills
                </p>
                <p className="truncate text-[12px] text-foreground/65">
                  Built for Claude Code, Codex, Cursor, and more.
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL: Clean centered login / signup form */}
      <div className="flex min-h-screen flex-col justify-between px-6 py-8 sm:px-10 lg:justify-center lg:px-14 xl:px-20">
        {/* Mobile-only brand link */}
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground lg:hidden"
        >
          <LogoMark size={18} />
          <span>Skills Gallery</span>
        </Link>

        <div className="mx-auto my-auto w-full max-w-[390px] py-6">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[12px] border border-border bg-surface/60">
              <LogoMark size={20} />
            </div>
            <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.025em] text-foreground">
              {mode === "signup"
                ? "Create your account"
                : "Welcome to Skills Gallery"}
            </h1>
            <p className="mt-1 text-[14px] text-muted">
              {mode === "signup"
                ? "Create your account to get started."
                : "Sign in to access your saved skills and settings."}
            </p>
          </div>

          {/* Mode toggle */}
          <div className="mt-5 grid grid-cols-2 rounded-[10px] border border-border bg-surface/60 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
                setConfirmationSent(false);
              }}
              className={`rounded-[7px] py-1.5 text-[13px] font-medium transition-colors ${
                mode === "signup"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setConfirmationSent(false);
              }}
              className={`rounded-[7px] py-1.5 text-[13px] font-medium transition-colors ${
                mode === "signin"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Sign in
            </button>
          </div>

          {/* OAuth buttons */}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loadingProvider !== null}
              onClick={() => void handleOAuth("google")}
              className="btn-secondary flex w-full items-center justify-center gap-2 px-3 py-2 text-[13.5px] font-medium disabled:opacity-60"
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
              className="btn-secondary flex w-full items-center justify-center gap-2 px-3 py-2 text-[13.5px] font-medium disabled:opacity-60"
            >
              <GitHubIcon />
              <span>
                {loadingProvider === "github" ? "Connecting…" : "GitHub"}
              </span>
            </button>
          </div>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-wider text-muted uppercase">
              Or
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
            <form
              onSubmit={(e) => void handleEmailSubmit(e)}
              className="space-y-3"
            >
              {mode === "signup" && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-first-name"
                      className="mb-1 block text-[12px] font-medium text-muted"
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
                      className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground transition-colors placeholder:text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-last-name"
                      className="mb-1 block text-[12px] font-medium text-muted"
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
                      className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground transition-colors placeholder:text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-[12px] font-medium text-muted"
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
                  className={`w-full rounded-[10px] border bg-background px-3 py-2 text-[14px] text-foreground transition-colors placeholder:text-muted/60 focus:ring-2 focus:outline-none ${
                    showTempWarning
                      ? "border-red-500/70 focus:border-red-500 focus:ring-red-500/15"
                      : "border-border focus:border-primary focus:ring-primary/15"
                  }`}
                />
                {showTempWarning && (
                  <p className="mt-1 flex items-start gap-1.5 text-[12px] text-red-500">
                    <AlertCircle
                      size={13.5}
                      strokeWidth={1.85}
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Temporary/disposable emails are blocked. Please use a
                      permanent email address.
                    </span>
                  </p>
                )}
              </div>

              <PasswordField
                id="auth-password"
                label="Password"
                value={password}
                onChange={setPassword}
                placeholder={
                  mode === "signup"
                    ? "12–16+ characters"
                    : "Enter your password"
                }
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                required
                disabled={loadingProvider !== null}
                showRequirements={mode === "signup"}
              />

              {mode === "signup" && (
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted">
                  <input
                    type="checkbox"
                    checked={optOutUpdates}
                    onChange={(e) => setOptOutUpdates(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-border accent-primary"
                  />
                  <span>Skip product update emails.</span>
                </label>
              )}

              <TurnstileWidget
                onVerify={setCaptchaToken}
                onExpire={() => setCaptchaToken("")}
                onError={() => setCaptchaToken("")}
                resetKey={captchaResetKey}
              />

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[10px] border border-red-500/25 bg-red-500/5 px-3 py-2 text-[12.5px] leading-snug text-red-500"
                >
                  <AlertCircle
                    size={14}
                    strokeWidth={1.85}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  loadingProvider !== null ||
                  showTempWarning ||
                  (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)
                }
                className="btn-primary flex w-full items-center justify-center rounded-[10px] px-4 py-2.5 text-[14px] font-medium disabled:opacity-60"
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

          <p className="mt-4 text-center text-[12px] leading-relaxed text-muted">
            By continuing, you agree to our{" "}
            <Link
              href="/terms"
              className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
            >
              Terms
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

        <p className="text-center text-[11.5px] text-muted lg:hidden">
          Same email across Google, GitHub, and email links automatically.
        </p>
      </div>
    </div>
  );
}
