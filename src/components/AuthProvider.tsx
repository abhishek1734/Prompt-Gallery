"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import { AuthDialog } from "@/components/AuthDialog";

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  openAuthDialog: (nextPath?: string) => void;
  closeAuthDialog: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  openAuthDialog: () => {},
  closeAuthDialog: () => {},
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [nextPath, setNextPath] = useState("/");

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadProfile(currentUser: User | null) {
      if (!currentUser) {
        if (active) setProfile(null);
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .maybeSingle();

      if (active) {
        setProfile((data as Profile | null) ?? null);
      }
    }

    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!active) return;
        const currentUser = data.user ?? null;
        setUser(currentUser);
        await loadProfile(currentUser);
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void loadProfile(nextUser);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  function openAuthDialog(customNext?: string) {
    if (customNext) {
      setNextPath(customNext);
    } else if (typeof window !== "undefined") {
      setNextPath(window.location.pathname + window.location.search);
    } else {
      setNextPath("/");
    }
    setAuthOpen(true);
  }

  function closeAuthDialog() {
    setAuthOpen(false);
  }

  async function refreshProfile() {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const currentUser = userData.user ?? null;
    setUser(currentUser);
    if (!currentUser) {
      setProfile(null);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();
    setProfile((data as Profile | null) ?? null);
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        openAuthDialog,
        closeAuthDialog,
        refreshProfile,
        signOut,
      }}
    >
      {children}
      <AuthDialog
        open={authOpen}
        nextPath={nextPath}
        onClose={closeAuthDialog}
      />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
