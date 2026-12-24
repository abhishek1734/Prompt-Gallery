import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPageClient } from "@/components/AuthPageClient";

export const metadata: Metadata = {
  title: "Sign in — Skills Gallery",
  description:
    "Create an account or sign in to Skills Gallery with Google, GitHub, or email.",
};

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-[15px] text-muted">
          Loading…
        </div>
      }
    >
      <AuthPageClient />
    </Suspense>
  );
}
