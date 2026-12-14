import { apiFetch } from "@/lib/api-client";
import type { EtatConsentement } from "@/lib/legal";

export const consentementApi = {
  etat: (): Promise<EtatConsentement> => apiFetch("/auth/consentement"),
  /** Patient : CGU + confidentialité. Professionnel : charte des professionnels. */
  accepter: (version: string, mode: "patient" | "pro" = "patient"): Promise<EtatConsentement> =>
    apiFetch("/auth/consentement", {
      method: "POST",
      body: JSON.stringify(mode === "pro" ? { version, charteAcceptee: true } : { version, cguAcceptees: true, rgpdAccepte: true }),
    }),
};
