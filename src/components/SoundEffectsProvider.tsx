"use client";

import { useEffect } from "react";
import { playClickSound } from "@/lib/sound";

const INTERACTIVE_SELECTOR =
  'button, a[href], summary, [role="tab"], [role="button"], [role="switch"]';

/**
 * Global listener that plays a subtle tactile click on interactive controls.
 * Respects disabled elements, [data-no-sound], and menu triggers that play
 * their own open/close cues.
 */
export function SoundEffectsProvider() {
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      // Only primary mouse button / touch tap
      if (event.button !== 0 && event.pointerType === "mouse") return;
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const el = target.closest<HTMLElement>(INTERACTIVE_SELECTOR);
      if (!el) return;
      if (el.hasAttribute("data-no-sound")) return;
      if ((el as HTMLButtonElement).disabled) return;
      if (el.getAttribute("aria-disabled") === "true") return;
      // Menu/dialog toggle buttons play open/close cues instead of a plain click
      if (el.getAttribute("aria-haspopup") === "dialog") return;
      if (el.getAttribute("aria-haspopup") === "menu") return;
      playClickSound();
    }

    document.addEventListener("pointerdown", handlePointerDown, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, {
        capture: true,
      });
    };
  }, []);

  return null;
}
