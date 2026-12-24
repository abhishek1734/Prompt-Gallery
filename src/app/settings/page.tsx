import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsClient } from "@/components/SettingsClient";

export const metadata: Metadata = {
  title: "Account settings — Skills Gallery",
  description:
    "Customize your Skills Gallery profile, preferred AI agents, and account preferences.",
};

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-[15px] text-muted">
          Loading settings…
        </div>
      }
    >
      <SettingsClient />
    </Suspense>
  );
}
