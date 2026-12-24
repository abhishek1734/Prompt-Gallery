import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { FadeIn } from "@/components/FadeIn";

export const metadata: Metadata = {
  title: "Privacy Policy — Skills Gallery",
  description: "How Skills Gallery handles account data, saved skills, and submissions.",
};

export default function PrivacyPage() {
  return (
    <PageShell activePage="about">
      <FadeIn>
        <article className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight text-foreground">
            Privacy Policy
          </h1>
          <p className="mt-2 text-[13px] text-muted">Last updated: December 2026</p>

          <section className="mt-8 space-y-4 text-[15px] leading-relaxed text-muted">
            <p>
              Skills Gallery is a curated directory of reusable AI skills. We
              collect only the minimum information needed to run accounts,
              personal bookmarks, likes, and community submissions.
            </p>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              Information we collect
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[14.5px] leading-relaxed text-muted">
              <li>
                <strong className="font-medium text-foreground">Account profile:</strong>{" "}
                Your name, email address, and avatar provided by Google or GitHub
                when you choose to sign in.
              </li>
              <li>
                <strong className="font-medium text-foreground">Library activity:</strong>{" "}
                Skills you like, bookmark, or submit for review.
              </li>
              <li>
                <strong className="font-medium text-foreground">Local preferences:</strong>{" "}
                Theme mode (light/dark) and card label display stored only in
                your browser&apos;s local storage.
              </li>
            </ul>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              How we use it
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              We use your data strictly to authenticate your session, sync your
              saved and liked skills across devices, and moderate community
              submissions. We do not sell personal data or run third-party ad
              trackers.
            </p>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              Third-party services
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              Authentication and database storage are powered by Supabase. The
              site is hosted on Vercel. External skill links point directly to
              their original GitHub repositories and upstream sources.
            </p>
          </section>

          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-[17px] font-medium text-foreground">
              Deletion &amp; contact
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              To request deletion of your account or a submitted skill, open an
              issue on{" "}
              <a
                href="https://github.com/abhishek1734/Skills-Gallery"
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                GitHub
              </a>
              .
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
