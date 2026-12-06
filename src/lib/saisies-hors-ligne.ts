import { useSyncExternalStore } from "react";
import Toast from "react-native-toast-message";
import { ApiError } from "@/lib/api-client";
import { cliniqueApi, messagerieApi, type RubriqueClinique } from "@/lib/api/carnet";
import {
  medicamentsApi,
  protocolsApi,
  vaccinationsApi,
  vitalsApi,
  type CreateAutoDeclaredMedicamentPayload,
  type CreateMesurePayload,
  type CreateVaccinPayload,
  type VitalKey,
} from "@/lib/api/dossier";
import { effacerChiffre, ecrireChiffre, lireChiffre } from "@/lib/stockage-chiffre";

// Saisies faites sans réseau (mesures, vaccins, médicaments, antécédents, messages) : gardées chiffrées
// sur l'appareil puis envoyées dans l'ordre au retour du réseau. Volontairement exclus : paiements,
// rendez-vous, partages, consentements, effacement, codes OTP — ils exigent une réponse immédiate du serveur.

export type Saisie =
  | { type: "constante"; pid: string; dto: { key: VitalKey; date: string; valeur: number } }
  | { type: "mesure-protocole"; pid: string; protocoleId: string; dto: CreateMesurePayload }
  | { type: "vaccin"; pid: string; dto: CreateVaccinPayload }
  | { type: "medicament"; pid: string; dto: CreateAutoDeclaredMedicamentPayload }
  | { type: "clinique"; pid: string; rubrique: RubriqueClinique; dto: Record<string, unknown> }
  | { type: "message"; conversationId: string; contenu: string };

type EnFile = Saisie & { id: string; creeLe: string };

/** Valeur renvoyée par une mutation quand la saisie a été mise en file d'attente. */
export const EN_ATTENTE = { enAttente: true } as const;
export type EnAttente = typeof EN_ATTENTE;
export const estEnAttente = (r: unknown): r is EnAttente =>
  typeof r === "object" && r !== null && (r as { enAttente?: unknown }).enAttente === true;

const FICHIER = "saisies-en-attente";

let file: EnFile[] = [];
let chargee: Promise<void> | null = null;
const abonnes = new Set<() => void>();

function charger(): Promise<void> {
  chargee ??= lireChiffre<EnFile[]>(FICHIER).then((f) => {
    file = Array.isArray(f) ? f : [];
    abonnes.forEach((a) => a());
  });
  return chargee;
}

async function sauver(nouvelle: EnFile[]): Promise<void> {
  file = nouvelle;
  if (file.length) await ecrireChiffre(FICHIER, file);
  else effacerChiffre(FICHIER);
  abonnes.forEach((a) => a());
}

function executer(s: Saisie): Promise<unknown> {
  switch (s.type) {
    case "constante":
      return vitalsApi.create(s.pid, s.dto);
    case "mesure-protocole":
      return protocolsApi.addMesure(s.pid, s.protocoleId, s.dto);
    case "vaccin":
      return vaccinationsApi.create(s.pid, s.dto);
    case "medicament":
      return medicamentsApi.create(s.pid, s.dto);
    case "clinique":
      return cliniqueApi.create(s.pid, s.rubrique, s.dto);
    case "message":
      return messagerieApi.send(s.conversationId, s.contenu);
  }
}

/** Une erreur sans réponse du serveur (pas de réseau, délai dépassé) : la saisie est gardée. */
const erreurReseau = (e: unknown) => !(e instanceof ApiError);

/**
 * Envoie la saisie ; sans réseau, la garde chiffrée sur l'appareil et renvoie EN_ATTENTE.
 * Une erreur du serveur (donnée refusée, droits…) remonte normalement.
 */
export async function envoyerOuGarder<T>(s: Saisie, horsLigne: boolean): Promise<T | EnAttente> {
  if (!horsLigne) {
    try {
      return (await executer(s)) as T;
    } catch (e) {
      if (!erreurReseau(e)) throw e;
    }
  }
  await charger();
  await sauver([...file, { ...s, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, creeLe: new Date().toISOString() }]);
  return EN_ATTENTE;
}

let envoiEnCours: Promise<{ envoyees: Saisie[]; refusees: number }> | null = null;

/**
 * Envoie la file dans l'ordre. S'arrête à la première erreur réseau (la suite attend le prochain retour du
 * réseau) ; une saisie refusée par le serveur est retirée (elle ne passerait jamais) et comptée.
 */
export function envoyerFile(): Promise<{ envoyees: Saisie[]; refusees: number }> {
  envoiEnCours ??= (async () => {
    await charger();
    const envoyees: Saisie[] = [];
    let refusees = 0;
    while (file.length) {
      const s = file[0];
      try {
        await executer(s);
        envoyees.push(s);
      } catch (e) {
        const reessayer = erreurReseau(e) || (e instanceof ApiError && (e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500));
        if (reessayer) break;
        refusees++;
      }
      // retrait par identifiant : une saisie ajoutée pendant l'envoi reste dans la file
      await sauver(file.filter((f) => f.id !== s.id));
    }
    return { envoyees, refusees };
  })().finally(() => {
    envoiEnCours = null;
  });
  return envoiEnCours;
}

/** À la déconnexion : rien ne doit rester sur l'appareil. */
export async function viderFile(): Promise<void> {
  await charger();
  await sauver([]);
}

export function useSaisiesEnAttente(): number {
  return useSyncExternalStore(
    (a) => {
      abonnes.add(a);
      void charger();
      return () => abonnes.delete(a);
    },
    () => file.length,
  );
}

export function annoncerMiseEnAttente(): void {
  Toast.show({
    type: "info",
    text1: "Gardé sur ce téléphone",
    text2: "Pas de réseau : ce sera envoyé automatiquement à son retour.",
  });
}
