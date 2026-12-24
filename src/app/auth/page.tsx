import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPageClient } from "@/components/AuthPageClient";
import { AuthSkeleton } from "@/components/Skeletons";

export const metadata: Metadata = {
  title: "Sign in — Skills Gallery",
  description:
    "Create an account or sign in to Skills Gallery with Google, GitHub, or email.",
};

export default function AuthPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <AuthPageClient />
    </Suspense>
  );
}
