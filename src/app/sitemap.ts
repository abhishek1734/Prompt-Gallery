import type { MetadataRoute } from "next";
import { getApprovedSkills } from "@/lib/skills";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://skillsgallery.vercel.app"
).replace(/\/+$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/submit`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const { skills } = await getApprovedSkills();

  const skillRoutes: MetadataRoute.Sitemap = skills
    .filter((skill) => Boolean(skill.slug))
    .map((skill) => {
      const modifiedIso =
        skill.repo_updated_at || skill.updated_at || skill.created_at;
      const modifiedDate = modifiedIso ? new Date(modifiedIso) : undefined;
      const validDate =
        modifiedDate && !Number.isNaN(modifiedDate.getTime())
          ? modifiedDate
          : undefined;

      return {
        url: `${SITE_URL}/skills/${encodeURIComponent(skill.slug)}`,
        ...(validDate ? { lastModified: validDate } : {}),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      };
    });

  return [...staticRoutes, ...skillRoutes];
}
