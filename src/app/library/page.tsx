import type { Metadata } from "next";
import { LibraryClient } from "@/components/LibraryClient";

export const metadata: Metadata = {
  title: "Library — Skills Gallery",
  description: "Your saved and liked AI skills.",
};

export default function LibraryPage() {
  return <LibraryClient />;
}
