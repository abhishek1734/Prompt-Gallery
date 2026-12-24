import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { FadeIn } from "@/components/FadeIn";

export const metadata: Metadata = {
  title: "Terms of Service — Skills Gallery",
  description: "Terms for browsing, using, and submitting AI skills on Skills Gallery.",
};

export default function TermsPage() {
  return (
    <PageShell activePage="about">
      <FadeIn>
        <article className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight text-foreground">
            Terms of Service
          </h1>
          <p className="mt-2 text-[13px] text-muted">Last updated: December 2026</p>

          <section className="mt-8 space-y-4 text-[15px] leading-relaxed text-muted">
            <p>
              By accessing or submitting content to Skills Gallery, you agree to
              the terms below.
            </p>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              Curation &amp; attribution
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              Skills indexed from public repositories remain the property of
              their original authors and are subject to each repository&apos;s
              license. Full instructions are displayed only when a permissive
              license allows it, with attribution and a link to the original
              source.
            </p>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              Community submissions
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              Only submit instructions you wrote or have permission to share.
              All submissions are reviewed before becoming public. We may edit,
              reject, or remove submissions that contain malware, secrets,
              copyrighted material without permission, or abusive content.
            </p>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              Use at your own discretion
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              AI skills and prompts are provided &ldquo;as is&rdquo; without
              warranty. Always review instructions, scripts, and audit results
              before running them inside your local environment or repository.
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="btn-secondary inline-flex items-center px-4 py-2 text-[13.5px]"
              >
                Back to gallery
              </Link>
            </div>
          </section>
        </article>
      </FadeIn>
    </PageShell>
  );
}
