"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { isSoundEnabled, setSoundEnabledStorage } from "@/lib/sound";

interface SettingsContextValue {
  showCardLabels: boolean;
  setShowCardLabels: (next: boolean) => void;
  toggleCardLabels: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (next: boolean) => void;
  toggleSound: () => void;
}

const STORAGE_KEY = "sg-show-card-labels";

const SettingsContext = createContext<SettingsContextValue>({
  showCardLabels: false,
  setShowCardLabels: () => {},
  toggleCardLabels: () => {},
  soundEnabled: true,
  setSoundEnabled: () => {},
  toggleSound: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  // Off by default so cards display cleanly without bottom metadata text
  const [showCardLabels, setShowCardLabelsState] = useState(false);
  // On by default for tactile click & menu sounds; users can mute anytime
  const [soundEnabled, setSoundEnabledState] = useState(true);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        if (localStorage.getItem(STORAGE_KEY) === "true") {
          setShowCardLabelsState(true);
        }
      } catch {
        // Ignore storage errors
      }
      setSoundEnabledState(isSoundEnabled());
    });
    return () => window.cancelAnimationFrame(frame);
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

  function setSoundEnabled(next: boolean) {
    setSoundEnabledState(next);
    setSoundEnabledStorage(next);
  }

  function toggleSound() {
    setSoundEnabled(!soundEnabled);
  }

  return (
    <SettingsContext.Provider
      value={{
        showCardLabels,
        setShowCardLabels,
        toggleCardLabels,
        soundEnabled,
        setSoundEnabled,
        toggleSound,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
