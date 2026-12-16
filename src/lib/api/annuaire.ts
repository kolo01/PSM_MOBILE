import { apiFetch } from "@/lib/api-client";

export interface ProSearchResult {
  id: string;
  nom: string;
  specialite: string;
  etablissementId?: string;
  etablissement?: string;
  ville: string;
  verifie: boolean;
  exerciceLibre: boolean;
  /** Modes de consultation pour lesquels le pro a des créneaux libres. */
  typesDisponibles?: CreneauType[];
  /** Type de professionnel (medecin, sage_femme…) : fixe l'avance demandée par un établissement. */
  profession?: string;
  /** Établissements où le professionnel consulte (ses créneaux peuvent y être pris). */
  etablissements?: { id: string; nom: string; ville?: string | null }[];
}

export interface SearchProsParams {
  specialite?: string;
  ville?: string;
  etablissement?: string;
  nom?: string;
  /** Ne garder que les pros qui ont des créneaux de ce mode (ex. Téléconsultation). */
  type?: CreneauType;
}

export function searchPros(params: SearchProsParams): Promise<ProSearchResult[]> {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const s = qs.toString();
  return apiFetch(`/annuaire/pros${s ? `?${s}` : ""}`);
}

export const VILLES_CI = [
  "Abidjan",
  "Bouaké",
  "Yamoussoukro",
  "San-Pédro",
  "Korhogo",
  "Daloa",
  "Man",
  "Gagnoa",
] as const;

export type CreneauType = "Présentiel" | "Téléconsultation" | "Visite à domicile";
export type CreneauStatut = "disponible" | "reserve" | "annule";

export interface Creneau {
  id: string;
  proId: string;
  date: string;
  dureeMin: number;
  type: CreneauType;
  statut: CreneauStatut;
  /** Créneau pris dans un établissement (pas de frais PSM, avance éventuelle). */
  etablissementId?: string | null;
  profession?: string | null;
}

export function fetchCreneauxDisponibles(proId: string): Promise<Creneau[]> {
  return apiFetch(`/annuaire/pros/${proId}/creneaux`);
}

/** Fiche d'un établissement : tarif, modes de paiement et avance par type de consultation. */
export interface FicheEtablissement {
  id: string;
  nom: string;
  ville?: string | null;
  adresse?: string | null;
  telephone?: string | null;
  rdvEnLigne: boolean;
  tarifConsultationXof: number;
  modesPaiement: ("sur_place" | "en_ligne" | "proche")[];
  /** Avance à payer pour réserver, par type de professionnel (déduite du tarif). */
  avancesXof?: Record<string, number>;
}

export function fetchFicheEtablissement(id: string): Promise<FicheEtablissement> {
  return apiFetch(`/annuaire/etablissements/${id}`);
}

/** Avance demandée pour ce type de professionnel (0 = rien à payer pour réserver). */
export function avancePour(avances: Record<string, number> | undefined, profession?: string | null): number {
  if (!avances || !profession) return 0;
  return Math.max(0, Math.round(Number(avances[profession] ?? 0)));
}
