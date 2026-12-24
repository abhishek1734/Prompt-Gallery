"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useMenuSound } from "@/lib/sound";

export interface MenuModalItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  hasSubmenu?: boolean;
  dividerAbove?: boolean;
}

interface MenuModalProps {
  open: boolean;
  onClose: () => void;
  items: MenuModalItem[];
  align?: "left" | "right";
  className?: string;
}

/**
 * Elevated rounded menu modal matching the clean soft-panel icon list style.
 */
export function MenuModal({
  open,
  onClose,
  items,
  align = "left",
  className = "",
}: MenuModalProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useMenuSound(open);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    function onPointerDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="menu"
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 3, scale: 0.96 }}
          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          style={{
            transformOrigin: align === "right" ? "top right" : "top left",
          }}
          className={`menu-modal absolute top-full z-40 mt-2 w-[232px] p-2 ${
            align === "right" ? "right-0" : "left-0"
          } ${className}`}
        >
          {items.map((item) => (
            <div key={item.id}>
              {item.dividerAbove && (
                <div className="my-1.5 border-t border-border" role="separator" />
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className="menu-modal-item flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-[14.5px] font-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center text-foreground/85">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.hasSubmenu && (
                  <ChevronRight
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0 text-muted"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
