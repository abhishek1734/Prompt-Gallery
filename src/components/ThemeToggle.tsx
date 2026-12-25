"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";

type Theme = "light" | "dark";

interface ViewTransition {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransition;
};

function getActiveTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "light" || attr === "dark") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function updateFavicon(theme: Theme) {
  if (typeof document === "undefined") return;
  const bg = theme === "dark" ? "%23111111" : "%23FFFFFF";
  const border = theme === "dark" ? "%232A2E3D" : "%23E2E5F0";
  const fg = theme === "dark" ? "%236370FF" : "%233B46F2";
  const svg =
    `data:image/svg+xml,` +
    `<svg width='32' height='32' viewBox='0 0 32 32' fill='none' xmlns='http://www.w3.org/2000/svg'>` +
    `<rect x='0.5' y='0.5' width='31' height='31' rx='7.5' fill='${bg}' stroke='${border}' stroke-width='1'/>` +
    `<rect x='6' y='6' width='9' height='12' rx='2.5' fill='${fg}'/>` +
    `<rect x='17' y='6' width='9' height='6.5' rx='2.5' fill='${fg}' fill-opacity='0.45'/>` +
    `<rect x='17' y='14.5' width='9' height='11.5' rx='2.5' fill='${fg}'/>` +
    `<rect x='6' y='20' width='9' height='6' rx='2.5' fill='${fg}' fill-opacity='0.45'/>` +
    `</svg>`;

  let link = document.querySelector<HTMLLinkElement>('link[data-dynamic-favicon="true"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.setAttribute("data-dynamic-favicon", "true");
    document.head.appendChild(link);
  }
  link.href = svg;
}

function applyTheme(next: Theme) {
  document.documentElement.setAttribute("data-theme", next);
  updateFavicon(next);
  try {
    localStorage.setItem("pg-theme", next);
  } catch {
    // Ignore storage errors in private contexts
  }
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const active = getActiveTheme();
      setTheme(active);
      updateFavicon(active);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function toggleTheme(e: MouseEvent<HTMLButtonElement>) {
    const current = theme ?? getActiveTheme();
    const next: Theme = current === "dark" ? "light" : "dark";
    const doc = document as DocumentWithTransition;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      applyTheme(next);
      setTheme(next);
      return;
    }

    // Use native View Transitions API for a smooth radial reveal from the toggle button
    if (typeof doc.startViewTransition === "function") {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX || rect.left + rect.width / 2;
      const y = e.clientY || rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = doc.startViewTransition(() => {
        applyTheme(next);
        setTheme(next);
      });

      void transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 900,
            easing: "cubic-bezier(0.4, 0, 0.2, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      });
      return;
    }

    // Fallback smooth color crossfade for browsers without View Transitions
    const root = document.documentElement;
    root.classList.add("theme-transitioning");
    applyTheme(next);
    setTheme(next);
    window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
    }, 820);
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="pressable relative inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:h-8 lg:w-8"
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={{ opacity: 0, rotate: -90, scale: 0.55 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.55 }}
            transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            className="inline-flex items-center justify-center"
          >
            <Sun
              size={19}
              strokeWidth={1.75}
              aria-hidden="true"
              className="lg:h-4 lg:w-4"
            />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={{ opacity: 0, rotate: 90, scale: 0.55 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: -90, scale: 0.55 }}
            transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            className="inline-flex items-center justify-center"
          >
            <Moon
              size={19}
              strokeWidth={1.75}
              aria-hidden="true"
              className="lg:h-4 lg:w-4"
            />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
