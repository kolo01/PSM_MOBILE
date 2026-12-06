/** Un seul libellé pour la médecine générale, qui n'est pas une spécialité (correction A6). */
export const MEDECINE_GENERALE = "Médecine générale";

/** Liste de secours si /referentiels est injoignable ; l'API la complète avec l'annuaire. */
export const SPECIALITES = [
  "Cardiologie",
  "Dentiste",
  "Diabétologie",
  "Drépanocytose",
  "Endocrinologie",
  "Gynécologie",
  "Neurologie",
  "Obstétrique",
  "Oncologie",
  "Ophtalmologie",
  "Pédiatrie",
  "Pneumologie",
  "Psychiatrie",
  "Urgences",
] as const;
