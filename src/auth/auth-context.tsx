import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as api from "@/lib/api-client";
import { effacerCopieLocale } from "@/lib/copie-locale";
import { ecrireChiffre, lireChiffre } from "@/lib/stockage-chiffre";

type AuthState = {
  user: Record<string, unknown> | null;
  isPatient: boolean;
  isPro: boolean;
  hydrated: boolean;
  registerPatient: (payload: api.RegisterPatientPayload) => Promise<void>;
  requestPatientOtp: (telephone: string, pin: string) => Promise<void>;
  verifyPatientOtp: (telephone: string, pin: string) => Promise<void>;
  loginPro: (numeroOrdre: string, pin: string) => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Record<string, unknown> | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const qc = useQueryClient();

  // Profil relu au démarrage ; gardé chiffré pour ouvrir le carnet sans réseau.
  const chargerMoi = async () => {
    const moi = await api.fetchMe();
    void ecrireChiffre("moi", moi).catch(() => undefined);
    return moi;
  };

  useEffect(() => {
    (async () => {
      const token = await api.getAccessToken();
      if (!token) {
        setHydrated(true);
        return;
      }
      try {
        setUser(await chargerMoi());
      } catch (e) {
        if (e instanceof api.ApiError && e.status === 401) {
          // session expirée ou révoquée : on repart de zéro
          await api.clearTokens();
          await effacerCopieLocale(qc);
        } else {
          // pas de réseau (ou serveur indisponible) : on garde la session et la dernière copie du profil
          setUser(await lireChiffre<Record<string, unknown>>("moi"));
        }
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const afterAuth = async (tokens: api.AuthTokens) => {
    // nouvelle session : aucune donnée d'un compte précédent ne doit rester
    await effacerCopieLocale(qc);
    await api.setTokens(tokens.accessToken, tokens.refreshToken);
    setUser(await chargerMoi());
  };

  const value: AuthState = {
    user,
    isPatient: user?.role === "patient",
    isPro: user?.role === "pro",
    hydrated,
    registerPatient: async (payload) => afterAuth(await api.registerPatient(payload)),
    requestPatientOtp: async (telephone, pin) => {
      await api.requestPatientOtp(telephone, pin);
    },
    verifyPatientOtp: async (telephone, pin) =>
      afterAuth(await api.verifyPatientOtp(telephone, pin)),
    loginPro: async (numeroOrdre, pin) => afterAuth(await api.loginPro(numeroOrdre, pin)),
    logout: async () => {
      const refreshToken = await api.getRefreshToken();
      if (refreshToken) {
        try {
          await api.logoutRequest(refreshToken);
        } catch {
          // best-effort : on déconnecte localement même si l'appel réseau échoue
        }
      }
      await api.clearTokens();
      await effacerCopieLocale(qc);
      setUser(null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
