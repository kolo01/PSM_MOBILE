// Espace professionnel : mêmes routes que le web (my-health-journal-next/src/lib/api/pro.ts et etablissement.ts).
import { apiFetch, ApiError } from "@/lib/api-client";
import type { PatientProfile } from "@/lib/api/patients";

const envoyer = <T>(path: string, body?: unknown, method = "POST"): Promise<T> =>
  apiFetch<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

// ---------- Profil ----------

export interface ProProfile {
  id: string;
  userId: string;
  numeroOrdre: string;
  nom: string;
  specialite: string;
  etablissement?: string | null;
  telephone?: string | null;
  email?: string | null;
  statut: "actif" | "suspendu" | "validation";
  profession?: string;
  capacites?: string[];
}

export const fetchMonProfilPro = (): Promise<ProProfile> => apiFetch("/pro/me");

/** Soignants qui peuvent ouvrir un accès d'urgence (même règle que le web). */
export const estSoignant = (p?: ProProfile) => !!p?.profession && ["medecin", "sage_femme", "infirmier"].includes(p.profession);

// ---------- Rendez-vous ----------

export type ProRdvType = "Présentiel" | "Téléconsultation" | "Visite à domicile";
export type ProRdvStatut = "En attente" | "Confirmé" | "Patient arrivé" | "En consultation" | "Effectué" | "Absent" | "Annulé";

export const STATUTS_RDV: ProRdvStatut[] = ["En attente", "Confirmé", "Patient arrivé", "En consultation", "Effectué", "Absent", "Annulé"];
export const TYPES_RDV: ProRdvType[] = ["Présentiel", "Téléconsultation", "Visite à domicile"];

export interface ProRdv {
  id: string;
  proId: string | null;
  etablissementId?: string | null;
  lieu?: string | null;
  numero?: string;
  patientId: string;
  patientNom: string;
  date: string;
  dureeMin: number;
  motif: string;
  type: ProRdvType;
  statut: ProRdvStatut;
  origine: "cabinet" | "en_ligne";
  montantXof?: number | null;
  statutPaiement?: "en_attente" | "paye" | "echoue" | null;
  createdAt: string;
}

export const proRdvApi = {
  list: (day?: string): Promise<ProRdv[]> => apiFetch(`/pro/rdv${day ? `?day=${day}` : ""}`),
  create: (dto: { patientId: string; date: string; dureeMin: number; motif: string; type: ProRdvType }): Promise<ProRdv> =>
    envoyer("/pro/rdv", dto),
  statut: (id: string, statut: ProRdvStatut): Promise<ProRdv> => envoyer(`/pro/rdv/${id}/statut`, { statut }, "PATCH"),
};

// ---------- Créneaux (disponibilités publiées aux patients) ----------

export interface Creneau {
  id: string;
  proId: string | null;
  etablissementId?: string | null;
  date: string;
  dureeMin: number;
  type: ProRdvType;
  statut: "disponible" | "reserve" | "annule";
}

export const creneauxApi = {
  list: (): Promise<Creneau[]> => apiFetch("/pro/creneaux"),
  generer: (dto: {
    date: string;
    heureDebut: string;
    heureFin: string;
    dureeMin: number;
    type: ProRdvType;
    etablissementId?: string | null;
  }): Promise<Creneau[]> => envoyer("/pro/creneaux/generer", dto),
  supprimer: (id: string): Promise<void> => apiFetch(`/pro/creneaux/${id}`, { method: "DELETE" }),
};

// ---------- Établissements (rattachements) ----------

export type AgendaGestion = "professionnel" | "etablissement";

export interface RattachementPro {
  id: string;
  statut: "en_attente" | "accepte" | "refuse" | "retire";
  agendaGerePar: AgendaGestion;
  demandeLe: string;
  reponduLe: string | null;
  etablissement: { id: string; nom: string; type: string; ville: string; adresse: string | null };
}

/** Route absente d'une API pas encore mise à jour : la rubrique est simplement masquée. */
export const routeAbsente = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 405);

export const proEtablissementsApi = {
  lister: async (): Promise<RattachementPro[] | null> => {
    try {
      return await apiFetch<RattachementPro[]>("/pro/etablissements");
    } catch (e) {
      if (routeAbsente(e)) return null;
      throw e;
    }
  },
  repondre: (id: string, accepte: boolean, agendaGerePar?: AgendaGestion) =>
    envoyer(`/pro/etablissements/${id}/repondre`, { accepte, agendaGerePar }),
  agenda: (id: string, agendaGerePar: AgendaGestion) => envoyer(`/pro/etablissements/${id}/agenda`, { agendaGerePar }, "PATCH"),
  quitter: (id: string): Promise<void> => apiFetch(`/pro/etablissements/${id}`, { method: "DELETE" }),
};

// ---------- Patients ----------

export type MotifAcces = "medecin_traitant" | "consentement" | "urgence_ou_orientation" | "rendez_vous" | null;
export const MOTIF_ACCES: Record<string, string> = {
  medecin_traitant: "Médecin traitant",
  consentement: "Consentement",
  urgence_ou_orientation: "Urgence / orientation",
  rendez_vous: "Rendez-vous",
};

export interface PatientSansAcces {
  id: string;
  psmId: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  sexe: "M" | "F";
  acces: false;
}

export const sansAcces = (p: PatientProfile | PatientSansAcces): p is PatientSansAcces => (p as PatientSansAcces).acces === false;

export const proPatientsApi = {
  mesPatients: (): Promise<{ patient: PatientProfile; motifAcces: MotifAcces }[]> => apiFetch("/pro/mes-patients"),
  rechercherPsm: (psmId: string): Promise<PatientProfile | PatientSansAcces> =>
    apiFetch(`/patients/by-psm/${encodeURIComponent(psmId.trim())}`),
  urgence: (patientId: string, motif: string) => envoyer(`/patients/${patientId}/acces-urgence`, { motif }),
};

// ---------- Alertes des protocoles de suivi ----------

export interface ProAlerte {
  id: string;
  patientId: string;
  patientNom: string;
  parametre: string;
  valeur: string;
  seuil: string;
  date: string;
  niveau: "critique" | "hors_seuil" | "non_suivi";
  detail?: string | null;
  traitee: boolean;
}

export const alertesApi = {
  list: (traitee?: boolean): Promise<ProAlerte[]> => apiFetch(`/pro/alerts${traitee === undefined ? "" : `?traitee=${traitee}`}`),
  traiter: (id: string): Promise<ProAlerte> => envoyer(`/pro/alerts/${id}/traiter`, undefined, "PATCH"),
};

// ---------- Dates ----------

const deux = (n: number) => String(n).padStart(2, "0");
/** Jour local AAAA-MM-JJ (l'API stocke en UTC = heure d'Abidjan). */
export const jourIso = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const heureDe = (iso: string) => iso.slice(11, 16);
export const prochainsJours = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
export const libelleJour = (d: Date) =>
  d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
export const heureValide = (h: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
