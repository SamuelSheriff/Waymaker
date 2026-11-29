import { useEffect, useState } from "react";
import { getAccountUser, supabase, toAccountUser, type AccountUser } from "./supabase";

export function useAccountSession(): { user: AccountUser | null; checking: boolean } {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    void getAccountUser().then((u) => {
      if (!active) return;
      setUser(u);
      setChecking(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(toAccountUser(session?.user));
      setChecking(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, checking };
}
