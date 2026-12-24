import { Suspense } from "react";
import { getApprovedSkills } from "@/lib/skills";
import { GalleryClient } from "@/components/GalleryClient";
import { GallerySkeleton } from "@/components/Skeletons";

async function GalleryLoader() {
  const { skills, error } = await getApprovedSkills();
  return <GalleryClient skills={skills} loadError={error} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<GallerySkeleton />}>
      <GalleryLoader />
    </Suspense>
  );
}
