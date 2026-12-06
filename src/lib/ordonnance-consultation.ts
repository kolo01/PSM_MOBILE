import type { Consultation, Ordonnance } from "@/lib/api/dossier";

/**
 * Ordonnance d'une consultation. Le médecin enregistre la consultation et l'ordonnance en deux
 * enregistrements distincts, sans lien entre eux : même patiente, même jour, même médecin
 * (consultation.professionnel = ordonnance.prescripteur). On les rapproche sur ces critères.
 */
export function ordonnanceDeConsultation(c: Consultation, ordonnances: Ordonnance[]): Ordonnance | undefined {
  const jour = c.date.slice(0, 10);
  const medecin = normaliser(c.professionnel);
  return ordonnances.find((o) => o.date.slice(0, 10) === jour && normaliser(o.prescripteur) === medecin);
}

/** Médicaments listés sur la consultation elle-même (l'API renvoie parfois [""] pour « aucun »). */
export function medicamentsDeConsultation(c: Consultation): string[] {
  return (c.ordonnance ?? []).map((m) => m.trim()).filter(Boolean);
}

function normaliser(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
