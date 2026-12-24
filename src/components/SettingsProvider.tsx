"use client";

import { createContext, useContext, useEffect, useState } from "react";

interface SettingsContextValue {
  showCardLabels: boolean;
  setShowCardLabels: (next: boolean) => void;
  toggleCardLabels: () => void;
}

const STORAGE_KEY = "sg-show-card-labels";

const SettingsContext = createContext<SettingsContextValue>({
  showCardLabels: false,
  setShowCardLabels: () => {},
  toggleCardLabels: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  // Off by default so cards display cleanly without bottom metadata text
  const [showCardLabels, setShowCardLabelsState] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "true") {
        const frame = window.requestAnimationFrame(() => {
          setShowCardLabelsState(true);
        });
        return () => window.cancelAnimationFrame(frame);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function setShowCardLabels(next: boolean) {
    setShowCardLabelsState(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }

  function toggleCardLabels() {
    setShowCardLabels(!showCardLabels);
  }

  return (
    <SettingsContext.Provider
      value={{ showCardLabels, setShowCardLabels, toggleCardLabels }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
