import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, setToken, setUnauthorizedHandler, tokenStore, type Me } from "./api";

type Session = {
  status: "loading" | "offline" | "signed-out" | "signed-in";
  me: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Try the saved sign-in again after opening with no connection. */
  retry: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<Session["status"]>("loading");
  const [me, setMe] = useState<Me | null>(null);

  const reset = useCallback(async () => {
    setToken(null);
    await tokenStore.clear().catch(() => undefined);
    qc.clear();
    setMe(null);
    setStatus("signed-out");
  }, [qc]);

  /** Restore the saved session. Only a refused token signs out; no connection keeps it and offers a retry. */
  const restore = useCallback(async () => {
    const saved = await tokenStore.get().catch(() => null);
    if (!saved) return setStatus("signed-out");
    setToken(saved);
    try {
      setMe(await api<Me>("me"));
      setStatus("signed-in");
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) await reset();
      else setStatus("offline");
    }
  }, [reset]);

  // Any 401 later drops back to sign-in.
  useEffect(() => {
    setUnauthorizedHandler(() => void reset());
    void (async () => restore())();
  }, [reset, restore]);

  const signIn = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string; me: Me }>("session", { body: { email, password } });
    setToken(r.token);
    await tokenStore.set(r.token);
    setMe(r.me);
    setStatus("signed-in");
  }, []);

  const signOut = useCallback(async () => {
    await api("session", { method: "DELETE" }).catch(() => undefined);
    await reset();
  }, [reset]);

  const value = useMemo(() => ({ status, me, signIn, signOut, retry: restore }), [status, me, signIn, signOut, restore]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside SessionProvider");
  return s;
}
