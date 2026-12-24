import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsClient } from "@/components/SettingsClient";
import { PageShell } from "@/components/PageShell";
import { SettingsSkeleton } from "@/components/Skeletons";

export const metadata: Metadata = {
  title: "Account settings — Skills Gallery",
  description:
    "Customize your Skills Gallery profile, preferred AI agents, and account preferences.",
};

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <PageShell activePage="detail">
          <SettingsSkeleton />
        </PageShell>
      }
    >
      <SettingsClient />
    </Suspense>
  );
}
