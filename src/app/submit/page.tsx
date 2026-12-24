import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { FadeIn } from "@/components/FadeIn";
import { SubmitSkillForm } from "@/components/SubmitSkillForm";

export const metadata: Metadata = {
  title: "Submit a skill — Skills Gallery",
  description: "Share a reusable AI skill for review and publication.",
};

export default function SubmitPage() {
  return (
    <PageShell activePage="submit">
      <FadeIn>
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <h1 className="text-[24px] font-medium tracking-tight text-foreground sm:text-[26px]">
            Submit a skill
          </h1>
          <p className="mt-1.5 text-[14.5px] text-muted">
            Share reusable instructions for AI agents. Every submission is
            reviewed before appearing in the public gallery.
          </p>
          <div className="mt-8">
            <SubmitSkillForm />
          </div>
        </div>
      </FadeIn>
    </PageShell>
  );
}
