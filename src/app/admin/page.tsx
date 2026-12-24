import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { FadeIn } from "@/components/FadeIn";
import { AdminQueueClient } from "@/components/AdminQueueClient";

export const metadata: Metadata = {
  title: "Review queue — Skills Gallery",
  description: "Admin review queue for submitted AI skills.",
};

export default function AdminPage() {
  return (
    <PageShell activePage="admin">
      <FadeIn>
        <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <h1 className="text-[24px] font-medium tracking-tight text-foreground">
            Review queue
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Approve, reject, or remove community-submitted skills.
          </p>
          <div className="mt-6">
            <AdminQueueClient />
          </div>
        </div>
      </FadeIn>
    </PageShell>
  );
}
