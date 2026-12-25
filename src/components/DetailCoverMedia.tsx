"use client";

import { useState } from "react";
import { SkillCoverArt } from "@/components/SkillCoverArt";
import type { SkillCategory } from "@/types/database";

interface DetailCoverMediaProps {
  imageUrl: string;
  title: string;
  slug: string;
  description: string;
  authorName: string;
  category: SkillCategory;
}

export function DetailCoverMedia({
  imageUrl,
  title,
  slug,
  description,
  authorName,
  category,
}: DetailCoverMediaProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="h-[220px] w-full sm:h-[300px] lg:h-[340px]">
        <SkillCoverArt
          title={title}
          slug={slug}
          description={description}
          authorName={authorName}
          category={category}
          size="detail"
        />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={title}
      onError={() => setFailed(true)}
      className="block h-auto max-h-[220px] w-full object-cover object-center sm:max-h-[300px] lg:max-h-[340px]"
    />
  );
}
