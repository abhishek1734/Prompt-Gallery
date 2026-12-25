export interface PasswordCheck {
  id: "length" | "upper" | "lower" | "number" | "special";
  label: string;
  suggestion: string;
  passed: boolean;
}

export type PasswordStrengthLevel = "empty" | "weak" | "fair" | "good" | "strong";

export interface PasswordValidationResult {
  checks: PasswordCheck[];
  score: number; // 0..5
  level: PasswordStrengthLevel;
  levelLabel: string;
  isValid: boolean;
  suggestions: string[];
}

const SPECIAL_CHAR_RE = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/;

export function validatePassword(password: string): PasswordValidationResult {
  const checks: PasswordCheck[] = [
    {
      id: "length",
      label: "12–16+ characters",
      suggestion: "Use at least 12 characters (12–16 recommended)",
      passed: password.length >= 12,
    },
    {
      id: "upper",
      label: "Uppercase letter (A–Z)",
      suggestion: "Add an uppercase letter (A–Z)",
      passed: /[A-Z]/.test(password),
    },
    {
      id: "lower",
      label: "Lowercase letter (a–z)",
      suggestion: "Add a lowercase letter (a–z)",
      passed: /[a-z]/.test(password),
    },
    {
      id: "number",
      label: "Number (0–9)",
      suggestion: "Add a number (0–9)",
      passed: /[0-9]/.test(password),
    },
    {
      id: "special",
      label: "Special character (! @ # $ %)",
      suggestion: "Add a special character (e.g. ! @ # $ %)",
      passed: SPECIAL_CHAR_RE.test(password),
    },
  ];

  const score = checks.filter((c) => c.passed).length;
  const isValid = score === checks.length;
  const suggestions = checks.filter((c) => !c.passed).map((c) => c.suggestion);

  let level: PasswordStrengthLevel = "empty";
  let levelLabel = "";
  if (password.length === 0) {
    level = "empty";
    levelLabel = "";
  } else if (score <= 2) {
    level = "weak";
    levelLabel = "Weak";
  } else if (score === 3) {
    level = "fair";
    levelLabel = "Fair";
  } else if (score === 4) {
    level = "good";
    levelLabel = "Good";
  } else {
    level = "strong";
    levelLabel = "Strong";
  }

  return {
    checks,
    score,
    level,
    levelLabel,
    isValid,
    suggestions,
  };
}

/**
 * Converts raw Supabase auth error strings into clear, actionable messages
 * without dumping raw character sets or leaking account existence.
 */
export function formatAuthError(
  rawMessage: string | null | undefined,
  context: "signin" | "signup" | "password" | "otp" = "signin"
): string {
  const msg = (rawMessage || "").trim();
  const lower = msg.toLowerCase();

  if (!msg) {
    return "Something went wrong. Please try again.";
  }

  // Raw Supabase weak password character-set dump
  if (
    lower.includes("should contain at least one character") ||
    lower.includes("weak_password") ||
    lower.includes("password is too weak") ||
    lower.includes("known to be weak")
  ) {
    return "Password doesn't meet all requirements. Use 12–16+ characters with at least one uppercase (A–Z), lowercase (a–z), number (0–9), and special character (! @ # $ %).";
  }

  if (
    lower.includes("same password") ||
    lower.includes("different from the old password") ||
    lower.includes("new password should be different")
  ) {
    return "Please choose a new password you haven't used before.";
  }

  if (lower.includes("invalid login credentials")) {
    if (context === "signin") {
      return "Email or password doesn't match. Check for typos — or if you signed up with Google or GitHub, use that button above instead.";
    }
    return "Your credentials could not be verified. Please double-check and try again.";
  }

  if (lower.includes("email not confirmed")) {
    return "Your email isn't verified yet. Open the confirmation link in your inbox (check spam/promotions too), then sign in again.";
  }

  if (lower.includes("user already registered") || lower.includes("already exists")) {
    return "An account with this email already exists. Switch to Sign in instead.";
  }

  if (
    lower.includes("token has expired") ||
    lower.includes("otp_expired") ||
    (context === "otp" && lower.includes("invalid"))
  ) {
    return "That verification code is invalid or has expired. Click Resend code to get a fresh one.";
  }

  if (lower.includes("captcha")) {
    return "Security check failed or expired. Complete the Cloudflare verification and try again.";
  }

  if (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("for security purposes, you can only request this after")
  ) {
    return "Too many attempts right now. Please wait about a minute before trying again.";
  }

  if (lower.includes("invalid email") || lower.includes("unable to validate email")) {
    return "Please enter a valid email address (for example, name@domain.com).";
  }

  return msg;
}
