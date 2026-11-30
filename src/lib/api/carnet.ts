// Fonctions « carnet de santé complet » : accès, notifications, contenu médical structuré,
// grossesse, documents signés, orientations, messagerie, proches, outils du professionnel.
import { apiFetch } from "@/lib/api-client";
import type { PatientProfile } from "@/lib/api/patients";

const post = <T>(path: string, body?: unknown, method = "POST"): Promise<T> =>
  apiFetch<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

// ---------- Notifications ----------

export interface AppNotification {
  id: string;
  type: string;
  titre: string;
  message: string;
  lien?: string | null;
  lueLe?: string | null;
  createdAt: string;
}

export const notificationsApi = {
  list: (): Promise<{ items: AppNotification[]; nonLues: number }> => apiFetch("/notifications"),
  read: (id: string): Promise<AppNotification> => post(`/notifications/${id}/lue`, undefined, "PATCH"),
  readAll: (): Promise<{ marquees: number }> => post("/notifications/tout-lire"),
};

// ---------- Partage (QR code) et accès d'urgence ----------

// « Mon accompagnement » : section protégée, jamais cochée par défaut.
export const SECTIONS_PARTAGE = ["Consultations", "Ordonnances", "Examens", "Vaccinations", "Constantes", "Antécédents", "Mon accompagnement"] as const;
export const DUREES_PARTAGE = [
  { heures: 1, label: "1 heure" },
  { heures: 24, label: "24 heures" },
  { heures: 72, label: "3 jours" },
  { heures: 168, label: "7 jours" },
  { heures: 720, label: "30 jours" },
] as const;

export interface ShareLink {
  id: string;
  patientId: string;
  token: string;
  sections: string[];
  expiresAt: string;
  revokedAt?: string | null;
  nbAcces: number;
  dernierAccesLe?: string | null;
  createdAt: string;
  /** partage (QR ponctuel), proche (proche de confiance) ou voyage (carnet transfrontalier). */
  usage?: "partage" | "proche" | "voyage";
  beneficiaire?: string | null;
  destination?: string | null;
}

export type OptionsPartage = { usage?: "partage" | "proche" | "voyage"; beneficiaire?: string; destination?: string };
/** Proche de confiance : accès durable, retiré à tout moment sans notification au proche. */
export const DUREES_PROCHE = [
  { heures: 720, label: "1 mois" },
  { heures: 2160, label: "3 mois" },
  { heures: 4380, label: "6 mois" },
  { heures: 8760, label: "1 an" },
] as const;

export const partagesApi = {
  list: (patientId: string): Promise<ShareLink[]> => apiFetch(`/patients/${patientId}/partages`),
  create: (patientId: string, sections: string[], dureeHeures: number, options: OptionsPartage = {}): Promise<ShareLink> =>
    post(`/patients/${patientId}/partages`, { sections, dureeHeures, ...options }),
  revoke: (patientId: string, id: string): Promise<ShareLink> =>
    post(`/patients/${patientId}/partages/${id}/revoquer`, undefined, "PATCH"),
};

/** Site web public (pages /partage et /verification) : la page de partage s'ouvre dans le navigateur du destinataire. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? "https://psm.mcmgroupe.com").replace(/\/+$/, "");

/** URL publique d'un lien de partage. */
export const urlPartage = (token: string): string => `${SITE_URL}/partage/${token}`;

export interface AccesUrgence {
  id: string;
  patientId: string;
  proId: string;
  proNom: string;
  motif: string;
  expiresAt: string;
  createdAt: string;
}

export const accesUrgenceApi = {
  list: (patientId: string): Promise<AccesUrgence[]> => apiFetch(`/patients/${patientId}/acces-urgence`),
  open: (patientId: string, motif: string): Promise<AccesUrgence> =>
    post(`/patients/${patientId}/acces-urgence`, { motif }),
};

// Contenu public d'un lien de partage (sans compte).
export interface PartagePublic {
  expireLe: string;
  sections: string[];
  patient: {
    psmId: string;
    nom: string;
    prenom: string;
    dateNaissance: string;
    sexe: "M" | "F";
    groupeSanguin?: string | null;
    allergies: string[];
    pathologiesChroniques: string[];
  };
  contactsUrgence: { prenom: string; nom: string; lien: string; tel: string }[];
  consultations?: { date: string; professionnel: string; specialite: string; etablissement: string; motif: string; diagnostic: string; conduite: string }[];
  ordonnances?: { id: string; date: string; prescripteur: string; medicaments: { nom: string; posologie: string; duree: string }[] }[];
  examensBio?: { id: string; date: string; labo: string; items: { nom: string; valeur: string; norme: string; alerte?: boolean }[] }[];
  vaccinations?: { id: string; nom: string; date: string; rappel?: string | null }[];
  constantes?: { id: string; key: string; date: string; valeur: number }[];
  antecedents?: Antecedent[];
  allergiesDetail?: Allergie[];
  pathologiesDetail?: Pathologie[];
}

export const publicApi = {
  partage: (token: string): Promise<PartagePublic> => apiFetch(`/partage/${token}`),
  verifierDocument: (
    empreinte: string,
  ): Promise<{ valide: boolean; type: string; titre: string; date: string; auteur: string; specialite?: string; patient: string; emisLe: string }> =>
    apiFetch(`/verification/document/${empreinte}`),
};

// ---------- Antécédents, hospitalisations, allergies, pathologies ----------

interface Declaration {
  id: string;
  patientId: string;
  source: "patient" | "pro";
  auteur?: string | null;
  validatedBy?: string | null;
  createdAt: string;
}

export type AntecedentType = "medical" | "chirurgical" | "familial" | "obstetrical" | "autre";
export interface Antecedent extends Declaration {
  type: AntecedentType;
  libelle: string;
  codeCim?: string | null;
  date?: string | null;
  notes?: string | null;
}
export interface Hospitalisation extends Declaration {
  etablissement: string;
  service?: string | null;
  motif: string;
  dateEntree: string;
  dateSortie?: string | null;
  compteRendu?: string | null;
}
export type Gravite = "legere" | "moderee" | "severe";
export interface Allergie extends Declaration {
  substance: string;
  reaction?: string | null;
  gravite: Gravite;
  dateDecouverte?: string | null;
}
export interface Pathologie extends Declaration {
  libelle: string;
  codeCim?: string | null;
  dateDiagnostic?: string | null;
  statut: "active" | "resolue";
  notes?: string | null;
}
export type RubriqueClinique = "antecedents" | "hospitalisations" | "allergies" | "pathologies";
export interface DossierClinique {
  antecedents: Antecedent[];
  hospitalisations: Hospitalisation[];
  allergies: Allergie[];
  pathologies: Pathologie[];
}

export const ANTECEDENT_LABELS: Record<AntecedentType, string> = {
  medical: "Médical",
  chirurgical: "Chirurgical",
  familial: "Familial",
  obstetrical: "Obstétrical",
  autre: "Autre",
};
export const GRAVITE_LABELS: Record<Gravite, string> = { legere: "Légère", moderee: "Modérée", severe: "Sévère" };

export const cliniqueApi = {
  all: (patientId: string): Promise<DossierClinique> => apiFetch(`/patients/${patientId}/clinique`),
  create: (patientId: string, type: RubriqueClinique, data: Record<string, unknown>) =>
    post(`/patients/${patientId}/clinique/${type}`, data),
  update: (patientId: string, type: RubriqueClinique, id: string, data: Record<string, unknown>) =>
    post(`/patients/${patientId}/clinique/${type}/${id}`, data, "PATCH"),
  validate: (patientId: string, type: RubriqueClinique, id: string) =>
    post(`/patients/${patientId}/clinique/${type}/${id}/valider`, undefined, "PATCH"),
  remove: (patientId: string, type: RubriqueClinique, id: string) =>
    apiFetch(`/patients/${patientId}/clinique/${type}/${id}`, { method: "DELETE" }),
};

// ---------- Grossesse ----------

export interface Grossesse {
  id: string;
  patientId: string;
  ddr: string;
  dpa: string;
  statut: "en_cours" | "terminee";
  issue?: string | null;
  dateIssue?: string | null;
  modeAccouchement?: string | null;
  poidsNaissance?: number | null;
  notes?: string | null;
  suiviPar?: string | null;
  createdAt: string;
}
export interface ConsultationPrenatale {
  id: string;
  grossesseId: string;
  date: string;
  termeSa?: number | null;
  poids?: number | null;
  tas?: number | null;
  tad?: number | null;
  hauteurUterine?: number | null;
  bcf?: number | null;
  presentation?: string | null;
  notes?: string | null;
  professionnel: string;
}
export interface GrossesseSuivi {
  grossesse: Grossesse;
  consultations: ConsultationPrenatale[];
  termeActuelSa: number | null;
}

export const ISSUES_GROSSESSE: Record<string, string> = {
  accouchement: "Accouchement",
  fausse_couche: "Fausse couche",
  interruption: "Interruption",
  grossesse_extra_uterine: "Grossesse extra-utérine",
  autre: "Autre",
};
export const MODES_ACCOUCHEMENT: Record<string, string> = {
  voie_basse: "Voie basse",
  cesarienne: "Césarienne",
  instrumental: "Instrumental",
};

export const grossessesApi = {
  list: (patientId: string): Promise<GrossesseSuivi[]> => apiFetch(`/patients/${patientId}/grossesses`),
  create: (patientId: string, data: { ddr: string; notes?: string }): Promise<Grossesse> =>
    post(`/patients/${patientId}/grossesses`, data),
  terminate: (patientId: string, id: string, data: Record<string, unknown>): Promise<Grossesse> =>
    post(`/patients/${patientId}/grossesses/${id}/terminer`, data, "PATCH"),
  addCpn: (patientId: string, id: string, data: Record<string, unknown>): Promise<ConsultationPrenatale> =>
    post(`/patients/${patientId}/grossesses/${id}/consultations-prenatales`, data),
};

// ---------- Documents médicaux signés ----------

export interface DocumentMedical {
  id: string;
  patientId: string;
  type: string;
  titre: string;
  contenu: string;
  auteurNom: string;
  auteurSpecialite?: string | null;
  date: string;
  empreinte: string;
  createdAt: string;
}
export const TYPES_DOCUMENT: Record<string, string> = {
  certificat: "Certificat médical",
  compte_rendu: "Compte rendu",
  lettre_sortie: "Lettre de sortie",
  lettre_liaison: "Lettre de liaison",
  arret_travail: "Arrêt de travail",
  autre: "Document médical",
};

export const documentsMedicauxApi = {
  list: (patientId: string): Promise<DocumentMedical[]> => apiFetch(`/patients/${patientId}/documents-medicaux`),
  create: (patientId: string, data: { type: string; titre?: string; contenu: string; date?: string }): Promise<DocumentMedical> =>
    post(`/patients/${patientId}/documents-medicaux`, data),
};

// ---------- Orientations ----------

export interface Orientation {
  id: string;
  patientId: string;
  deProId: string;
  deProNom: string;
  versProId: string;
  versProNom: string;
  specialite?: string | null;
  motif: string;
  lettre: string;
  urgence: boolean;
  statut: "envoyee" | "acceptee" | "refusee" | "terminee";
  reponse?: string | null;
  reponduLe?: string | null;
  createdAt: string;
  /** Sections partagées (absent = tout le dossier, orientations antérieures). */
  sections?: string[] | null;
}
export const STATUT_ORIENTATION: Record<Orientation["statut"], string> = {
  envoyee: "Envoyée",
  acceptee: "Acceptée",
  refusee: "Refusée",
  terminee: "Clôturée",
};

export const orientationsApi = {
  listPatient: (patientId: string): Promise<Orientation[]> => apiFetch(`/patients/${patientId}/orientations`),
  create: (
    patientId: string,
    data: { versProId: string; motif: string; lettre: string; urgence?: boolean; sections?: string[]; accordPersonne?: boolean },
  ): Promise<Orientation> =>
    post(`/patients/${patientId}/orientations`, data),
  listPro: (sens: "recues" | "envoyees"): Promise<{ orientation: Orientation; patientNom: string; patientPsmId?: string }[]> =>
    apiFetch(`/pro/orientations?sens=${sens}`),
  reply: (id: string, statut: "acceptee" | "refusee" | "terminee", reponse?: string): Promise<Orientation> =>
    post(`/pro/orientations/${id}`, { statut, reponse }, "PATCH"),
};

// ---------- Messagerie ----------

export interface ConversationResume {
  id: string;
  sujet: string;
  patientId: string;
  patientNom: string;
  proId: string;
  proNom: string;
  proSpecialite?: string | null;
  dernierMessage?: string | null;
  dernierMessageLe: string;
  nonLus: number;
}
export interface MessageItem {
  id: string;
  conversationId: string;
  auteurUserId: string;
  auteurRole: "patient" | "pro";
  auteurNom: string;
  contenu: string;
  lueLe?: string | null;
  createdAt: string;
}

export const messagerieApi = {
  list: (): Promise<ConversationResume[]> => apiFetch("/messagerie/conversations"),
  open: (data: { proId?: string; patientId?: string; sujet: string; message: string }): Promise<ConversationResume> =>
    post("/messagerie/conversations", data),
  messages: (id: string): Promise<MessageItem[]> => apiFetch(`/messagerie/conversations/${id}/messages`),
  send: (id: string, contenu: string): Promise<MessageItem> => post(`/messagerie/conversations/${id}/messages`, { contenu }),
};

// ---------- Proches (carnets des enfants / personnes à charge) ----------

export interface Proche extends PatientProfile {
  tuteurPatientId?: string | null;
  lienTuteur?: string | null;
}
export const LIENS_PROCHE = ["Enfant", "Parent", "Conjoint", "Personne à charge"] as const;

export const prochesApi = {
  list: (patientId: string): Promise<Proche[]> => apiFetch(`/patients/${patientId}/dependants`),
  create: (
    patientId: string,
    data: {
      nom: string;
      prenom: string;
      dateNaissance: string;
      sexe: "M" | "F";
      lien: string;
      idCmu?: string;
      groupeSanguin?: string;
      /** Le tuteur certifie être représentant légal et consent pour la personne à sa charge. */
      consentementRepresentant: boolean;
    },
  ): Promise<Proche> => post(`/patients/${patientId}/dependants`, data),
  /** Transfert du carnet à la personne devenue majeure (son propre téléphone et son propre PIN). */
  autonomie: (patientId: string, procheId: string, data: { telephone: string; pin: string }): Promise<{ success: true; psmId: string }> =>
    post(`/patients/${patientId}/dependants/${procheId}/autonomie`, data),
};

// ---------- Profil étendu, effacement ----------

export interface ProfilEtendu {
  medecinTraitantProId?: string | null;
  medecinTraitantNom?: string | null;
  personneConfiance?: { nom?: string; lien?: string; telephone?: string } | null;
  directivesAnticipees?: string | null;
  tuteurPatientId?: string | null;
  lienTuteur?: string | null;
}

export interface ErasureRequestPatient {
  id: string;
  patientId: string;
  executionPrevueLe: string;
  statut: string;
  origine: string;
  createdAt: string;
}

export const profilApi = {
  update: (patientId: string, data: Record<string, unknown>): Promise<PatientProfile & ProfilEtendu> =>
    post(`/patients/${patientId}`, data, "PATCH"),
  erasureCurrent: (patientId: string): Promise<ErasureRequestPatient | null> => apiFetch(`/patients/${patientId}/erasure-request`),
  requestErasure: (patientId: string): Promise<ErasureRequestPatient> => post(`/patients/${patientId}/erasure-request`),
  cancelErasure: (requestId: string): Promise<ErasureRequestPatient> =>
    post(`/patients/erasure-requests/${requestId}/cancel`, undefined, "PATCH"),
};

// ---------- Outils du professionnel ----------

export type MotifAcces = "medecin_traitant" | "consentement" | "urgence_ou_orientation" | "rendez_vous" | null;
export const MOTIF_ACCES_LABELS: Record<string, string> = {
  medecin_traitant: "Médecin traitant",
  consentement: "Consentement",
  urgence_ou_orientation: "Urgence / orientation",
  rendez_vous: "Rendez-vous",
};

export interface ValidationItem {
  categorie: string;
  id: string;
  patientId: string;
  patientNom: string;
  libelle: string;
  date?: string | null;
  declareLe?: string | null;
  validation: string;
}

export interface OrdonnancePharmacie {
  ordonnance: {
    id: string;
    patientId: string;
    date: string;
    prescripteur: string;
    medicaments: { nom: string; posologie: string; duree: string }[];
    code?: string | null;
    delivreeLe?: string | null;
    delivreeParNom?: string | null;
  };
  patient: { nom: string; prenom: string; dateNaissance: string; sexe: "M" | "F"; allergies: string[] } | null;
}

export interface PatientSansAcces {
  id: string;
  psmId: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  sexe: "M" | "F";
  acces: false;
}

export const proTravailApi = {
  mesPatients: (): Promise<{ patient: PatientProfile; motifAcces: MotifAcces }[]> => apiFetch("/pro/mes-patients"),
  validations: (): Promise<ValidationItem[]> => apiFetch("/pro/validations"),
  valider: (item: ValidationItem) =>
    post(item.validation, item.validation.includes("/clinique/") ? undefined : { validatedBy: "" }, "PATCH"),
  ordonnance: (code: string): Promise<OrdonnancePharmacie> => apiFetch(`/pro/ordonnances/${encodeURIComponent(code.trim())}`),
  delivrer: (code: string): Promise<OrdonnancePharmacie["ordonnance"]> =>
    post(`/pro/ordonnances/${encodeURIComponent(code.trim())}/delivrer`, undefined, "PATCH"),
  rechercherPsm: (psmId: string): Promise<PatientProfile | PatientSansAcces> =>
    apiFetch(`/patients/by-psm/${encodeURIComponent(psmId.trim())}`),
};

export const CAPACITES = {
  CONSULTATION: "consultation.ecrire",
  ORDONNANCE: "ordonnance.ecrire",
  DELIVRANCE: "ordonnance.delivrer",
  CONSTANTES: "constantes.ecrire",
  EXAMENS: "examens.ecrire",
  VACCINATION: "vaccination.ecrire",
  PROTOCOLE: "protocole.ecrire",
  ANTECEDENTS: "antecedents.ecrire",
  GROSSESSE: "grossesse.ecrire",
  DOCUMENT: "document.signer",
  ORIENTATION: "orientation.ecrire",
  VALIDATION: "declaration.valider",
  SANTE_MENTALE: "sante_mentale.ecrire",
  // Volet VBG
  ACCOMPAGNEMENT: "accompagnement.ecrire",
  PREUVE: "preuve.ajouter",
  PRESTATION_VBG: "vbg.prestation",
} as const;
