// Volet VBG (« Mon accompagnement » côté survivante, menu VBG côté structures, suivi VBG du PNLVBG).
// Le jeton d'ouverture de la section n'est gardé qu'en mémoire, jamais sur l'appareil : fermer l'appli
// ou faire une sortie rapide referme la section. Seul le choix du camouflage est mémorisé (SecureStore).

import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";
import { apiFetch } from "@/lib/api-client";

// ---------- Jeton d'ouverture (mémoire seulement) ----------

let jeton: { valeur: string; expire: number } | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

export function definirJeton(valeur: string, expireLe: string) {
  jeton = { valeur, expire: new Date(expireLe).getTime() };
  prevenir();
}
export function oublierJeton() {
  jeton = null;
  prevenir();
}
function jetonValide(): string | null {
  if (jeton && jeton.expire > Date.now()) return jeton.valeur;
  if (jeton) jeton = null;
  return null;
}
/** true tant que la section « Mon accompagnement » est ouverte (code saisi il y a moins de 30 min). */
export function useSectionOuverte(): boolean {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      const t = setInterval(f, 30_000);
      return () => {
        abonnes.delete(f);
        clearInterval(t);
      };
    },
    () => jetonValide() !== null,
    () => false,
  );
}

/** Appel d'une route protégée : 423 = section verrouillée (jeton expiré) → on l'oublie. */
async function protege<T>(path: string, options: RequestInit = {}): Promise<T> {
  try {
    return await apiFetch<T>(path, { ...options, headers: { ...(options.headers ?? {}), "X-Accompagnement": jetonValide() ?? "" } });
  } catch (e) {
    if ((e as { status?: number }).status === 423) oublierJeton();
    throw e;
  }
}
const corps = (data: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(data) });

// ---------- Types ----------

export type Option = { value: string; label: string };
export interface Referentiel {
  typesPrestation: Option[];
  typesViolence: Option[];
  typesPreuve: Option[];
  statuts: string[];
  numerosAide: { numero: string; libelle: string }[];
  joursRelance: number;
}
export type Camouflage = "aucun" | "calculatrice" | "meteo" | "notes";
export interface EtatAccompagnement {
  actif: boolean;
  codeDefini: boolean;
  code: string | null;
  camouflage: Camouflage;
  notificationsNeutres: boolean;
  contenuMasque: boolean;
  nomVisible: boolean;
  typesViolence: string[];
}
export interface Evaluation {
  note: number;
  aTemps?: boolean | null;
  respect?: boolean | null;
  bienOrientee?: boolean | null;
  problemeRegle?: boolean | null;
  commentaire?: string | null;
  evalueeLe?: string;
}
export interface PrestationVbg {
  id: string;
  type: string;
  typeLibelle: string;
  etablissementNom: string;
  date: string;
  statut: "fait" | "en_cours" | "planifie";
  source: "survivante" | "structure";
  proNom: string | null;
  quiAOriente: string | null;
  etat: "evalue" | "a_evaluer" | "prevu";
  orientation: { versEtablissementNom: string; datePrevue: string | null; acceptee: boolean | null; arrivee: boolean | null } | null;
  evaluation: Evaluation | null;
}
export interface ElementScelle {
  id: string;
  categorie: "preuve" | "note";
  type: string;
  typeLibelle: string;
  titre: string;
  contenu: string | null;
  fichierUrl: string | null;
  fichierNom: string | null;
  empreinte: string;
  auteurType: "patient" | "pro";
  auteurNom: string;
  etablissementNom: string | null;
  createdAt: string;
}
export interface StructureVbg {
  id: string;
  nom: string;
  type: string;
  ville: string;
  region: string;
}

export const ETAT_LIBELLE: Record<PrestationVbg["etat"], string> = { evalue: "Évalué", a_evaluer: "À évaluer", prevu: "Prévu" };
export const QUESTIONS_EVALUATION = [
  { cle: "aTemps", libelle: "J'ai été reçue à temps" },
  { cle: "respect", libelle: "J'ai été traitée avec respect" },
  { cle: "bienOrientee", libelle: "J'ai été bien orientée pour la suite" },
  { cle: "problemeRegle", libelle: "Mon problème a été réglé" },
] as const;

// ---------- Survivante ----------

const base = (pid: string) => `/patients/${pid}/accompagnement`;

export const accompagnementApi = {
  referentiel: (): Promise<Referentiel> => apiFetch("/vbg/referentiel"),
  structures: (): Promise<StructureVbg[]> => apiFetch("/pro/vbg/structures"),
  etat: (pid: string): Promise<EtatAccompagnement> => apiFetch(base(pid)),
  activer: async (pid: string, code: string): Promise<EtatAccompagnement> => {
    const r = await apiFetch<EtatAccompagnement & { jeton: string; expireLe: string }>(`${base(pid)}/activer`, corps({ code }));
    definirJeton(r.jeton, r.expireLe);
    return r;
  },
  deverrouiller: async (pid: string, code: string): Promise<void> => {
    const r = await apiFetch<{ jeton: string; expireLe: string }>(`${base(pid)}/deverrouiller`, corps({ code }));
    definirJeton(r.jeton, r.expireLe);
  },
  reglages: (pid: string, data: Partial<EtatAccompagnement>): Promise<EtatAccompagnement> =>
    protege(`${base(pid)}/reglages`, corps(data, "PATCH")),
  changerCode: (pid: string, ancien: string, nouveau: string): Promise<{ success: true }> =>
    protege(`${base(pid)}/code`, corps({ ancien, nouveau })),
  desactiver: (pid: string): Promise<{ success: true }> => protege(base(pid), { method: "DELETE" }),
  parcours: (pid: string): Promise<PrestationVbg[]> => protege(`${base(pid)}/parcours`),
  declarer: (
    pid: string,
    data: { type: string; etablissementId?: string; etablissementNom?: string; date: string; quiAOriente?: string; evaluation?: Evaluation },
  ): Promise<PrestationVbg> => protege(`${base(pid)}/prestations`, corps(data)),
  evaluer: (pid: string, id: string, evaluation: Evaluation): Promise<PrestationVbg> =>
    protege(`${base(pid)}/prestations/${id}/evaluation`, corps(evaluation)),
  elements: (pid: string, categorie?: "preuve" | "note"): Promise<ElementScelle[]> =>
    protege(`${base(pid)}/elements${categorie ? `?categorie=${categorie}` : ""}`),
  ajouterPreuve: (pid: string, data: { type: string; titre: string; contenu?: string; fichierUrl?: string; fichierNom?: string }): Promise<ElementScelle> =>
    protege(`${base(pid)}/elements`, corps(data)),
  rappel: (pid: string): Promise<{ structure: string }> => apiFetch(`${base(pid)}/rappel`, { method: "POST" }),
  demandeRdv: (pid: string, data: { etablissementId?: string; creneau?: string }): Promise<{ structure: string }> =>
    protege(`${base(pid)}/demande-rdv`, corps(data)),
};

// ---------- Assistant (démo : réponses préparées ; l'assistant IA complet est prévu fin janvier 2027) ----------

export const LANGUES_ASSISTANT = [
  { code: "fr", libelle: "Français" },
  { code: "en", libelle: "English" },
  { code: "dyu", libelle: "Dioula" },
  { code: "bci", libelle: "Baoulé" },
  { code: "bev", libelle: "Bété" },
] as const;
export type LangueAssistant = (typeof LANGUES_ASSISTANT)[number]["code"];

type Textes = { accueil: string; droits: string; aide: string; rdv: string; confirme: string; pasCompris: string; actions: [string, string, string] };
const FR: Textes = {
  accueil: "Bonjour. Je peux vous aider à prendre un rendez-vous, vous expliquer vos droits ou vous indiquer où trouver de l'aide. Que souhaitez-vous ?",
  droits:
    "Vous avez le droit d'être écoutée, soignée gratuitement en urgence, d'obtenir un certificat médical et d'être accompagnée pour porter plainte si vous le souhaitez. Rien n'est fait sans votre accord.",
  aide: "Appel gratuit 24 h/24 : 1308. Écoute et santé mentale : 143. Le bouton « J'ai besoin d'aide » est toujours en haut de l'écran.",
  rdv: "Je peux transmettre une demande de rendez-vous à une structure. Choisissez-la, et indiquez si vous le souhaitez un moment qui vous convient.",
  confirme: "Votre demande a bien été transmise.",
  pasCompris: "Je n'ai pas bien compris. Choisissez une des propositions ci-dessous.",
  actions: ["Prendre un rendez-vous", "Mes droits", "Où trouver de l'aide"],
};
const EN: Textes = {
  accueil: "Hello. I can help you book an appointment, explain your rights or tell you where to find help. What would you like?",
  droits:
    "You have the right to be listened to, to receive free emergency care, to obtain a medical certificate and to be supported if you wish to file a complaint. Nothing is done without your consent.",
  aide: "Free call, 24/7: 1308. Listening and mental health: 143. The \"I need help\" button is always at the top of the screen.",
  rdv: "I can send an appointment request to a facility. Choose it and, if you wish, say when suits you.",
  confirme: "Your request has been sent.",
  pasCompris: "I did not understand. Please choose one of the options below.",
  actions: ["Book an appointment", "My rights", "Where to find help"],
};

/** Textes de l'assistant. Dioula, baoulé et bété : version orale prévue avec l'assistant complet ; en attendant, réponses en français. */
export function textesAssistant(langue: LangueAssistant): Textes & { avertissement: string | null } {
  if (langue === "en") return { ...EN, avertissement: null };
  if (langue === "fr") return { ...FR, avertissement: null };
  const nom = LANGUES_ASSISTANT.find((l) => l.code === langue)!.libelle;
  return { ...FR, avertissement: `La version en ${nom} (à l'oral) arrive avec l'assistant complet. En attendant, je vous réponds en français.` };
}

// ---------- PSM Pro, menu VBG ----------

export interface LigneFileActive {
  code: string;
  nom: string | null;
  typesViolence: string[];
  prestations: number;
  derniereDate: string | null;
  derniereType: string | null;
  aRelancer: boolean;
  nouvelle: boolean;
  orienteeVersNous: boolean;
  statut: "nouvelle" | "en_cours" | "suivie";
}
export interface FicheSurvivante {
  code: string;
  nom: string | null;
  typesViolence: string[];
  parcours: PrestationVbg[];
  sectionProtegeeOuverte: boolean;
  elements: ElementScelle[];
}

export const vbgProApi = {
  fileActive: (): Promise<LigneFileActive[]> => apiFetch("/pro/vbg/file-active"),
  fiche: (code: string): Promise<FicheSurvivante> => apiFetch(`/pro/vbg/fiches/${encodeURIComponent(code)}`),
  prestation: (data: {
    code: string;
    type: string;
    date: string;
    statut: string;
    notes?: string;
    typesViolence?: string[];
    versEtablissementId?: string;
    orientationDatePrevue?: string;
    orientationAcceptee?: boolean;
  }): Promise<PrestationVbg> => apiFetch("/pro/vbg/prestations", corps(data)),
  note: (code: string, data: { titre: string; contenu: string }): Promise<ElementScelle> =>
    apiFetch(`/pro/vbg/fiches/${encodeURIComponent(code)}/notes`, corps(data)),
  preuve: (code: string, data: { type: string; titre: string; contenu?: string; fichierUrl?: string; fichierNom?: string }): Promise<ElementScelle> =>
    apiFetch(`/pro/vbg/fiches/${encodeURIComponent(code)}/preuves`, corps(data)),
};

// ---------- PNLVBG (chiffres anonymes et agrégés) ----------

export const vbgNationalApi = {
  tableau: (): Promise<{
    survivantesSuivies: number;
    partCertificat: number | null;
    partSanteMentale: number | null;
    satisfactionMoyenne: number | null;
    parPrestation: { type: string; libelle: string; survivantes: number }[];
    parRegion: { region: string; survivantes: number }[];
  }> => apiFetch("/vbg/national/tableau"),
  tracabilite: (): Promise<{
    survivantesSuivies: number;
    parcoursComplets: number;
    delaiMoyenPremiersSoinsJours: number | null;
    orientations: number;
    orientationsAbouties: number;
    partOrientationsAbouties: number | null;
    aRelancer: number;
    joursRelance: number;
    etapes: { etape: string; libelle: string; survivantes: number }[];
    delais: { de: string; vers: string; joursMoyens: number | null }[];
  }> => apiFetch("/vbg/national/tracabilite"),
  evaluations: (): Promise<{
    parService: { service: string; moyenne: number | null; evaluations: number }[];
    questions: { question: string; partOui: number | null; reponses: number }[];
    structuresAAccompagner: { structure: string; moyenne: number; evaluations: number }[];
  }> => apiFetch("/vbg/national/evaluations"),
  structures: (): Promise<{
    recensees: number;
    raccordees: number;
    tauxRaccordement: number | null;
    parType: { type: string; recensees: number; raccordees: number; taux: number | null }[];
    paysPartenaires: string[];
  }> => apiFetch("/vbg/national/structures"),
};

// ---------- Camouflage (mobile) ----------

const CLE_CAMOUFLAGE = "psm_ecran_demarrage";

/** Écran d'ouverture de l'appli : la calculatrice si la personne a activé le camouflage. */
export async function lireCamouflage(): Promise<Camouflage> {
  try {
    return ((await SecureStore.getItemAsync(CLE_CAMOUFLAGE)) as Camouflage | null) ?? "aucun";
  } catch {
    return "aucun";
  }
}
export async function memoriserCamouflage(c: Camouflage): Promise<void> {
  try {
    if (c === "aucun") await SecureStore.deleteItemAsync(CLE_CAMOUFLAGE);
    else await SecureStore.setItemAsync(CLE_CAMOUFLAGE, c);
  } catch {
    // Stockage indisponible : l'appli s'ouvrira sur l'accueil.
  }
}
