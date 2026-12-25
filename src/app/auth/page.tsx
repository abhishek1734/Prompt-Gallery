import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPageClient, type ShowcaseSkill } from "@/components/AuthPageClient";
import { AuthSkeleton } from "@/components/Skeletons";
import { getApprovedSkills } from "@/lib/skills";

export const metadata: Metadata = {
  title: "Sign in — Skills Gallery",
  description:
    "Create an account or sign in to Skills Gallery with Google, GitHub, or email.",
};

async function AuthPageContent() {
  const { skills } = await getApprovedSkills();
  const showcaseSkills: ShowcaseSkill[] = skills.slice(0, 18).map((s) => ({
    id: s.id,
    title: s.title,
    slug: s.slug,
    category: s.category,
    authorName: s.author_name || s.author?.name || "Skills Gallery",
  }));

  return <AuthPageClient showcaseSkills={showcaseSkills} />;
}

export default function AuthPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <AuthPageContent />
    </Suspense>
  );
}
