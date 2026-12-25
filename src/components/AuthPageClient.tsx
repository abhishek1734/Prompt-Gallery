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
  const [emailStep, setEmailStep] = useState<"email" | "details">("email");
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

      {/* RIGHT PANEL: Clean minimal centered login / signup flow */}
      <div className="flex min-h-screen flex-col justify-between px-6 py-8 sm:px-10 lg:justify-center lg:px-14 xl:px-20">
        {/* Mobile-only brand link */}
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground lg:hidden"
        >
          <LogoMark size={18} />
          <span>Skills Gallery</span>
        </Link>

        <div className="mx-auto my-auto w-full max-w-[380px] py-6">
          <div className="flex flex-col items-center text-center">
            <LogoMark size={28} />
            <h1 className="mt-4 text-[30px] leading-[1.12] font-bold tracking-[-0.03em] text-foreground">
              Build your skill stack
            </h1>
            <p className="mt-2.5 max-w-[310px] text-[14.5px] leading-relaxed text-muted">
              Save proven skills and workflows so your AI agents always know
              what to do.
            </p>
          </div>

          {confirmationSent ? (
            <div className="mt-7 rounded-[16px] border border-primary/25 bg-primary/5 p-5 text-center">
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
            <div className="mt-7 space-y-4">
              {/* Google pill button */}
              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={() => void handleOAuth("google")}
                className="pressable flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-surface text-[14.5px] font-medium text-foreground ring-1 ring-border/70 transition-colors hover:bg-surface-hover disabled:opacity-60"
              >
                <GoogleIcon />
                <span>
                  {loadingProvider === "google"
                    ? "Connecting…"
                    : "Continue with Google"}
                </span>
              </button>

              {/* Hairline divider */}
              <div className="flex items-center gap-3 px-2">
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
                <span className="text-[12.5px] font-normal text-muted">or</span>
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>

              {/* Email pill with embedded Continue button */}
              <form
                onSubmit={(e) => {
                  if (emailStep === "email") {
                    e.preventDefault();
                    setError(null);
                    if (!isValidEmailFormat(emailTrimmed)) {
                      setError(
                        "Please enter a valid email address (for example, name@domain.com)."
                      );
                      return;
                    }
                    if (isDisposableEmail(emailTrimmed)) {
                      setError(
                        "Temporary or disposable email addresses are not allowed. Please use a permanent email."
                      );
                      return;
                    }
                    setEmailStep("details");
                    return;
                  }
                  void handleEmailSubmit(e);
                }}
                className="space-y-3"
              >
                <div>
                  <label htmlFor="auth-email" className="sr-only">
                    Email address
                  </label>
                  <div
                    className={`flex h-12 items-center rounded-full bg-surface p-1.5 pl-4 ring-1 transition-all focus-within:ring-2 ${
                      showTempWarning
                        ? "ring-red-500/70 focus-within:ring-red-500/35"
                        : "ring-border/70 focus-within:ring-primary/35"
                    }`}
                  >
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError(null);
                      }}
                      autoComplete="email"
                      placeholder="Email address"
                      className="min-w-0 flex-1 bg-transparent text-[14.5px] text-foreground placeholder:text-muted focus:outline-none"
                    />
                    {emailStep === "email" ? (
                      <button
                        type="submit"
                        disabled={loadingProvider !== null || showTempWarning}
                        className="pressable inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-primary px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-55"
                      >
                        Continue
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEmailStep("email");
                          setPassword("");
                          setError(null);
                        }}
                        className="pressable inline-flex h-8 shrink-0 items-center justify-center rounded-full px-3 text-[12px] font-medium text-muted hover:text-foreground"
                      >
                        Change
                      </button>
                    )}
                  </div>
                  {showTempWarning && (
                    <p className="mt-1.5 flex items-start gap-1.5 px-2 text-[12px] text-red-500">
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

                {/* Expanded details step (mode switch + optional name + password + Turnstile) */}
                {emailStep === "details" && (
                  <div className="space-y-3 rounded-[16px] border border-border bg-surface/40 p-4">
                    <div className="grid grid-cols-2 rounded-full border border-border bg-background p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMode("signup");
                          setError(null);
                        }}
                        className={`rounded-full py-1.5 text-[12.5px] font-medium transition-colors ${
                          mode === "signup"
                            ? "bg-primary text-white shadow-xs"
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
                        }}
                        className={`rounded-full py-1.5 text-[12.5px] font-medium transition-colors ${
                          mode === "signin"
                            ? "bg-primary text-white shadow-xs"
                            : "text-muted hover:text-foreground"
                        }`}
                      >
                        Sign in
                      </button>
                    </div>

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
                            placeholder="First name"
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
                            placeholder="Last name"
                            className="w-full rounded-[10px] border border-border bg-background px-3 py-2 text-[14px] text-foreground transition-colors placeholder:text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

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

                    <button
                      type="submit"
                      disabled={
                        loadingProvider !== null ||
                        showTempWarning ||
                        (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)
                      }
                      className="pressable flex h-11 w-full items-center justify-center rounded-full bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
                    >
                      {loadingProvider === "email"
                        ? mode === "signup"
                          ? "Creating account…"
                          : "Signing in…"
                        : mode === "signup"
                          ? "Create account"
                          : "Sign in"}
                    </button>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[12px] border border-red-500/25 bg-red-500/5 px-3.5 py-2.5 text-[12.5px] leading-snug text-red-500"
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
              </form>

              {/* Subtle GitHub link matching reference layout */}
              <div className="pt-0.5 text-center">
                <button
                  type="button"
                  disabled={loadingProvider !== null}
                  onClick={() => void handleOAuth("github")}
                  className="inline-flex items-center justify-center gap-1.5 text-[13.5px] font-medium text-muted transition-colors hover:text-foreground disabled:opacity-60"
                >
                  <span>
                    {loadingProvider === "github"
                      ? "Connecting to GitHub…"
                      : "Continue with GitHub"}
                  </span>
                </button>
              </div>
            </div>
          )}

          <p className="mt-5 text-center text-[12.5px] leading-relaxed text-muted">
            By continuing you agree to our{" "}
            <Link
              href="/terms"
              className="text-foreground/85 underline decoration-border underline-offset-4 hover:text-foreground"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="text-foreground/85 underline decoration-border underline-offset-4 hover:text-foreground"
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
