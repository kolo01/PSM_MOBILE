import { apiFetch } from "@/lib/api-client";
import type { EtatConsentement } from "@/lib/legal";

export const consentementApi = {
  etat: (): Promise<EtatConsentement> => apiFetch("/auth/consentement"),
  accepter: (version: string): Promise<EtatConsentement> =>
    apiFetch("/auth/consentement", { method: "POST", body: JSON.stringify({ version, cguAcceptees: true, rgpdAccepte: true }) }),
};
