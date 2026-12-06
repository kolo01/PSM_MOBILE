import { onlineManager, type Query, type QueryClient } from "@tanstack/react-query";
import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from "expo-network";
import { effacerChiffre, ecrireChiffre, lireChiffre } from "@/lib/stockage-chiffre";
import { viderFile } from "@/lib/saisies-hors-ligne";

// Copie du carnet lisible sans réseau : le cache react-query, limité aux rubriques ci-dessous, est
// enregistré chiffré sur l'appareil (voir stockage-chiffre) et relu au démarrage.

/** Rubriques du carnet gardées pour la lecture hors ligne. */
const RUBRIQUES = new Set([
  "auth-me",
  "patients",
  "vitals",
  "vitals-catalog",
  "rdv",
  "protocols",
  "proches",
  "ordonnances",
  "documents",
  "documents-medicaux",
  "notifications",
  "vaccinations",
  "referentiels",
  "legal",
  "grossesses",
  "exams",
  "contacts-urgence",
  "consultations",
  "clinique",
  "sante-mentale",
  "orientations",
  "nutrition",
  "medicaments",
  "journal",
  "family",
  "assurances",
  "consents",
]);
// Jamais gardés : « Mon accompagnement » (VBG), partages, paiements, messagerie, créneaux, accès d'urgence.

export const DUREE_COPIE = 1000 * 60 * 60 * 24 * 14; // 14 jours sans réseau

export const garderHorsLigne = (q: Query) =>
  q.state.status === "success" && typeof q.queryKey[0] === "string" && RUBRIQUES.has(q.queryKey[0]);

const FICHIER = "copie-carnet";
let enAttente: PersistedClient | null = null;
let minuterie: ReturnType<typeof setTimeout> | null = null;

/** Persisteur chiffré ; l'écriture est regroupée (au plus une par seconde). */
export const persisteur: Persister = {
  persistClient: (client) => {
    enAttente = client;
    minuterie ??= setTimeout(() => {
      minuterie = null;
      const c = enAttente;
      enAttente = null;
      if (c) void ecrireChiffre(FICHIER, c).catch(() => undefined);
    }, 1000);
  },
  restoreClient: async () => (await lireChiffre<PersistedClient>(FICHIER)) ?? undefined,
  removeClient: () => {
    if (minuterie) clearTimeout(minuterie);
    minuterie = null;
    enAttente = null;
    effacerChiffre(FICHIER);
  },
};

const enLigne = (s: NetworkState) => s.isConnected !== false && s.isInternetReachable !== false;

/** React Query suit l'état du réseau : sans réseau, les lectures attendent et la copie locale s'affiche. */
export function brancherReseau() {
  onlineManager.setEventListener((setOnline) => {
    void getNetworkStateAsync().then((s) => setOnline(enLigne(s))).catch(() => undefined);
    const abonnement = addNetworkStateListener((s) => setOnline(enLigne(s)));
    return () => abonnement.remove();
  });
}

/** Déconnexion : plus aucune donnée de santé sur l'appareil (copie, saisies en attente, cache mémoire). */
export async function effacerCopieLocale(qc: QueryClient): Promise<void> {
  qc.clear();
  persisteur.removeClient();
  effacerChiffre("moi");
  await viderFile();
}
