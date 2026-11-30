/**
 * Textes juridiques de Pass Santé Mousso. Source unique : l'API (config/legal/textes.json, servi par
 * GET /legal), partagée avec le site web. Changer un texte côté API impose de changer sa version :
 * chaque utilisateur devra alors l'accepter de nouveau à sa connexion suivante.
 */

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://passmoussov2.leadagro.net";

export type SectionLegale = { titre: string; paragraphes: string[] };

export interface Editeur {
  raisonSociale: string;
  formeJuridique?: string;
  rccm?: string;
  siege?: string;
  contactDonnees?: string;
  recepisseArtci?: string;
}

export interface TextesLegaux {
  versionConditions: string;
  versionCharte: string;
  editeur: Editeur;
  conditions: SectionLegale[];
  confidentialite: SectionLegale[];
  charte: SectionLegale[];
  textesDeReference: string[];
}

export interface EtatConsentement {
  role: "patient" | "pro" | "admin";
  document: "conditions" | "charte" | null;
  versionEnVigueur: string | null;
  versionAcceptee: string | null;
  accepteLe: string | null;
  par: "patient" | "representant_legal" | null;
  aJour: boolean;
}

export async function fetchTextesLegaux(): Promise<TextesLegaux> {
  const res = await fetch(`${API_URL}/legal`);
  if (!res.ok) throw new Error(`Textes juridiques indisponibles (${res.status})`);
  return res.json();
}

/** "2026-11-15" → "15/11/2026", sans passer par Date (pas de décalage de fuseau horaire). */
export function fmtVersion(version?: string | null): string {
  if (!version) return "";
  const [a, m, j] = version.split("-");
  return j && m && a ? `${j}/${m}/${a}` : version;
}

/** Mentions de l'éditeur renseignées côté API (les champs vides ne sont pas affichés). */
export function mentionsEditeur(e?: Editeur): string[] {
  if (!e) return [];
  return [
    [e.raisonSociale, e.formeJuridique].filter(Boolean).join(", "),
    e.rccm && `RCCM : ${e.rccm}`,
    e.siege && `Siège : ${e.siege}`,
    e.recepisseArtci && `Formalité ARTCI : ${e.recepisseArtci}`,
    e.contactDonnees && `Protection des données : ${e.contactDonnees}`,
  ].filter((x): x is string => !!x);
}
