import { Suspense } from "react";
import { getApprovedSkills } from "@/lib/skills";
import { GalleryClient } from "@/components/GalleryClient";

function GalleryFallback() {
  return (
    <div className="min-h-screen bg-background px-6 py-8 text-center text-[14px] text-muted">
      Loading gallery…
    </div>
  );
}

async function GalleryLoader() {
  const { skills, error } = await getApprovedSkills();
  return <GalleryClient skills={skills} loadError={error} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<GalleryFallback />}>
      <GalleryLoader />
    </Suspense>
  );
}
