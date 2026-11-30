// Calendrier du Programme élargi de vaccination (PEV) de Côte d'Ivoire, pour les enfants.
// Sert d'aide au suivi : la référence reste le carnet officiel et l'avis du soignant.

export interface DoseCalendrier {
  antigene: string;
  dose: number;
  age: string;
  /** Âge recommandé en jours depuis la naissance. */
  jours: number;
}

/** Antigène → comment reconnaître une vaccination enregistrée (type et/ou mots du nom). */
const RECONNAISSANCE: Record<string, { types?: string[]; mots?: RegExp }> = {
  BCG: { mots: /bcg/i },
  "Polio oral (VPO)": { types: ["Polio"], mots: /vpo|polio oral|bopv/i },
  "Hépatite B": { types: ["Hépatite B"] },
  "Pentavalent (DTC-HepB-Hib)": { types: ["DTP"], mots: /penta|dtc|dtp/i },
  Pneumocoque: { mots: /pneumo|pcv/i },
  Rotavirus: { types: ["Rotavirus"], mots: /rota/i },
  "Polio injectable (VPI)": { mots: /vpi|ipv|injectable/i },
  "Rougeole-Rubéole (RR)": { types: ["Rougeole"], mots: /rougeole|rr\b|ror/i },
  "Fièvre jaune": { types: ["Fièvre jaune"], mots: /fi[eè]vre jaune|stamaril/i },
  "Méningite A": { types: ["Méningite"], mots: /m[eé]ning|menafrivac/i },
};

export const CALENDRIER_PEV: DoseCalendrier[] = [
  { antigene: "BCG", dose: 1, age: "Naissance", jours: 0 },
  { antigene: "Polio oral (VPO)", dose: 1, age: "Naissance", jours: 0 },
  { antigene: "Hépatite B", dose: 1, age: "Naissance", jours: 0 },
  { antigene: "Pentavalent (DTC-HepB-Hib)", dose: 1, age: "6 semaines", jours: 42 },
  { antigene: "Polio oral (VPO)", dose: 2, age: "6 semaines", jours: 42 },
  { antigene: "Pneumocoque", dose: 1, age: "6 semaines", jours: 42 },
  { antigene: "Rotavirus", dose: 1, age: "6 semaines", jours: 42 },
  { antigene: "Pentavalent (DTC-HepB-Hib)", dose: 2, age: "10 semaines", jours: 70 },
  { antigene: "Polio oral (VPO)", dose: 3, age: "10 semaines", jours: 70 },
  { antigene: "Pneumocoque", dose: 2, age: "10 semaines", jours: 70 },
  { antigene: "Rotavirus", dose: 2, age: "10 semaines", jours: 70 },
  { antigene: "Pentavalent (DTC-HepB-Hib)", dose: 3, age: "14 semaines", jours: 98 },
  { antigene: "Polio oral (VPO)", dose: 4, age: "14 semaines", jours: 98 },
  { antigene: "Pneumocoque", dose: 3, age: "14 semaines", jours: 98 },
  { antigene: "Polio injectable (VPI)", dose: 1, age: "14 semaines", jours: 98 },
  { antigene: "Rougeole-Rubéole (RR)", dose: 1, age: "9 mois", jours: 274 },
  { antigene: "Fièvre jaune", dose: 1, age: "9 mois", jours: 274 },
  { antigene: "Méningite A", dose: 1, age: "9 mois", jours: 274 },
  { antigene: "Rougeole-Rubéole (RR)", dose: 2, age: "15 mois", jours: 456 },
];

export type StatutDose = "faite" | "a_venir" | "en_retard";

export interface DoseSuivie extends DoseCalendrier {
  statut: StatutDose;
  prevueLe: Date;
}

/** Croise le calendrier avec les vaccinations enregistrées (doses comptées par antigène). */
export function suivreCalendrier(dateNaissance: string, vaccins: { nom: string; type: string }[]): DoseSuivie[] {
  const naissance = new Date(dateNaissance);
  const aujourdhui = new Date();
  const faites: Record<string, number> = {};
  for (const [antigene, r] of Object.entries(RECONNAISSANCE)) {
    faites[antigene] = vaccins.filter((v) => (r.types?.includes(v.type) ?? false) || (r.mots?.test(v.nom) ?? false)).length;
  }
  // VPO et VPI partagent le type « Polio » : une dose nommée VPI ne compte pas comme VPO.
  faites["Polio oral (VPO)"] = vaccins.filter((v) => (v.type === "Polio" || /vpo|polio/i.test(v.nom)) && !/vpi|ipv|injectable/i.test(v.nom)).length;

  return CALENDRIER_PEV.map((d) => {
    const prevueLe = new Date(naissance.getTime() + d.jours * 86_400_000);
    const statut: StatutDose = faites[d.antigene] >= d.dose ? "faite" : prevueLe < aujourdhui ? "en_retard" : "a_venir";
    return { ...d, statut, prevueLe };
  });
}
