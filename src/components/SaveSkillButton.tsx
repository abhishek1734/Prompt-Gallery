"use client";

import { Bookmark } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";

interface SaveSkillButtonProps {
  title: string;
}

export function SaveSkillButton({ title }: SaveSkillButtonProps) {
  const [notice, setNotice] = useState(false);
  const { user, openAuthDialog } = useAuth();

  function handleSave() {
    if (!user) {
      openAuthDialog();
      return;
    }
    setNotice(true);
    window.setTimeout(() => setNotice(false), 2400);
  }

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleSave}
        aria-label={`Save ${title}`}
        className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Save</span>
      </button>

      {notice && (
        <span
          role="status"
          className="absolute right-0 bottom-full mb-2 whitespace-nowrap rounded-full bg-foreground px-3 py-1 text-[11.5px] font-medium text-background shadow-md"
        >
          Saving arrives in Phase 6
        </span>
      )}
    </div>
  );
}
