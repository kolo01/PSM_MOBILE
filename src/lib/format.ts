import type { MoyenPaiement } from "@/lib/api/dossier";

/**
 * Dates au format 03/11/2026 sur tous les écrans (correction A7 du 11/11/2026). Accepte
 * « 2026-11-03 » (date seule, lue sans décalage de fuseau) ou un horodatage ISO complet.
 */
export function fmtDate(valeur?: string | null): string {
  if (!valeur) return "—";
  const seule = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur);
  if (seule) return `${seule[3]}/${seule[2]}/${seule[1]}`;
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return valeur;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** 03/11/2026 à 09:30 */
export function fmtDateHeure(valeur?: string | null): string {
  if (!valeur) return "—";
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return valeur;
  return `${fmtDate(valeur)} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}

/** Libellé court pour un axe de graphique : 03/11 */
export function fmtJourMois(valeur: string): string {
  return fmtDate(valeur).slice(0, 5);
}

/** 10 000 FCFA */
export function fmtFcfa(montant: number): string {
  return `${montant.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
}

export const LIBELLE_MOYEN_PAIEMENT: Record<MoyenPaiement, string> = {
  moov_money: "Moov Money",
};
