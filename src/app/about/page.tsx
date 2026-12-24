import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { FadeIn } from "@/components/FadeIn";

export const metadata: Metadata = {
  title: "About — Skills Gallery",
  description:
    "Learn what Skills Gallery is and how to share a reusable AI skill.",
};

export default function AboutPage() {
  return (
    <PageShell activePage="about">
      <FadeIn>
        <div className="px-4 py-8 sm:px-8 md:px-12 lg:px-16 lg:py-12 xl:px-[112px]">
          <article className="max-w-2xl">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight text-foreground">
            About Skills Gallery
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            Skills Gallery is a curated collection of reusable AI skills and
            prompts for writing, coding, design, research, marketing, and
            productivity. Each entry works across AI agents and can be copied or
            downloaded as Markdown in one click.
          </p>

          <section className="mt-10 border-t border-border pt-8">
            <h2 className="text-[18px] font-medium text-foreground">
              How skills are shared
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Every skill in the gallery is reviewed before it becomes public.
              Only publish instructions you wrote or have permission to share,
              and always credit the original author and license.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/"
                className="btn-primary inline-flex items-center px-4 py-2 text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Browse skills
              </Link>
            </div>
          </section>

          <section className="mt-10 border-t border-border pt-8">
            <h2 className="text-[18px] font-medium text-foreground">
              Using a skill
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-muted">
              <li>Open a skill card to read its instructions and example output.</li>
              <li>
                Click <strong className="font-medium text-foreground">Copy skill</strong> or{" "}
                <strong className="font-medium text-foreground">Download .md</strong>.
              </li>
              <li>Paste the instructions into your AI agent or save the file into your skills folder.</li>
            </ol>
          </section>

          <section id="sponsor" className="mt-10 scroll-mt-20 border-t border-border pt-8">
            <h2 className="text-[18px] font-medium text-foreground">
              Sponsor Skills Gallery
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Skills Gallery currently has no sponsors. If you build AI tools or
              developer products and want to appear in the sidebar sponsor slot,
              reach out through the GitHub repository to reserve a spot.
            </p>
            <div className="mt-5">
              <a
                href="https://github.com/abhishek1734/Skills-Gallery"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex items-center px-4 py-2 text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Get in touch on GitHub
              </a>
            </div>
          </section>
          </article>
        </div>
      </FadeIn>
    </PageShell>
  );
}
