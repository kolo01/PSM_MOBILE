import { apiFetch, ApiError } from "@/lib/api-client";

// ---------- Consultations ----------

export interface PieceJointe {
  filename: string;
  fileUrl: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  date: string;
  professionnel: string;
  specialite: string;
  etablissement: string;
  motif: string;
  diagnostic: string;
  conduite: string;
  ordonnance?: string[];
  anamnese?: string;
  examenClinique?: string;
  diagnosticsSecondaires?: string[];
  /** Absent des réponses adressées au patient — voir ConsultationsController côté API. */
  notesInternes?: string;
  piecesJointes?: PieceJointe[];
  signature: string;
  createdAt: string;
}

export const consultationsApi = {
  list: (patientId: string): Promise<Consultation[]> =>
    apiFetch(`/patients/${patientId}/consultations`),
};

// ---------- Ordonnances ----------

export type Medicament = { nom: string; posologie: string; duree: string };

export interface Ordonnance {
  id: string;
  patientId: string;
  date: string;
  prescripteur: string;
  medicaments: Medicament[];
  imported: boolean;
  /** Code de délivrance (QR) vérifié par le pharmacien. */
  code?: string | null;
  delivreeLe?: string | null;
  delivreeParNom?: string | null;
  createdAt: string;
}

export const ordonnancesApi = {
  list: (patientId: string): Promise<Ordonnance[]> => apiFetch(`/patients/${patientId}/ordonnances`),
};

// ---------- Consentements ----------

export type ConsentType = "ponctuel" | "suivi" | "urgence" | "protocole";
export type ConsentStatut = "actif" | "en_attente" | "revoque" | "expire";

export interface Consent {
  id: string;
  patientId: string;
  beneficiaireEmail: string;
  proId?: string;
  /** Renseignés uniquement une fois le compte pro rattaché (proId non nul). */
  beneficiaire?: string;
  role?: string;
  etablissement?: string;
  type: ConsentType;
  sections: string[];
  dateDebut: string;
  dateFin: string;
  statut: ConsentStatut;
  createdAt: string;
}

export interface CreateConsentPayload {
  beneficiaireEmail: string;
  type: ConsentType;
  sections: string[];
  dateDebut: string;
  dateFin: string;
}

export const consentsApi = {
  list: (patientId: string): Promise<Consent[]> => apiFetch(`/patients/${patientId}/consents`),
  create: (patientId: string, dto: CreateConsentPayload): Promise<Consent> =>
    apiFetch(`/patients/${patientId}/consents`, { method: "POST", body: JSON.stringify(dto) }),
  revoke: (patientId: string, id: string): Promise<Consent> =>
    apiFetch(`/patients/${patientId}/consents/${id}/revoke`, { method: "PATCH" }),
};

// ---------- Protocoles & mesures (utilisé par le graphique tension du dashboard) ----------

export interface Mesure {
  id: string;
  protocolId: string;
  date: string;
  valeur: number;
  unite: string;
}

export interface Protocol {
  id: string;
  patientId: string;
  pathologie: string;
  parametre: string;
  unite: string;
  frequence: string;
  prescripteur: string;
  datePrescription: string;
  seuilMin?: number;
  seuilMax?: number;
  instructions?: string;
  duree?: string;
  rappelsSms: boolean;
  statut: "actif" | "termine";
  /** De la plus ancienne à la plus récente ; pour la tension, les mêmes relevés que « Mes constantes ». */
  mesures: Mesure[];
  derniereMesure?: Mesure | null;
  createdAt: string;
}

export interface CreateMesurePayload {
  date: string;
  valeur: number;
  unite: string;
}

export const protocolsApi = {
  list: (patientId: string): Promise<Protocol[]> => apiFetch(`/patients/${patientId}/protocols`),
  addMesure: (patientId: string, id: string, dto: CreateMesurePayload): Promise<Mesure> =>
    apiFetch(`/patients/${patientId}/protocols/${id}/mesures`, {
      method: "POST",
      body: JSON.stringify(dto),
    }),
};

// ---------- Documents importés ----------

export type DocType = "ordonnance" | "compte_rendu" | "biologie" | "imagerie" | "vaccination" | "autre";

export interface ImportedDoc {
  id: string;
  patientId: string;
  type: DocType;
  date: string;
  praticien?: string;
  note?: string;
  filename: string;
  fileUrl: string;
  validatedBy?: string;
  validatedDate?: string;
  consentementLe?: string;
  createdAt: string;
}

export interface CreateImportedDocPayload {
  type: DocType;
  date: string;
  praticien?: string;
  note?: string;
  filename: string;
  fileUrl: string;
  /** Consentement explicite de la patiente, obligatoire à chaque import. */
  consentement: boolean;
}

export const documentsApi = {
  list: (patientId: string): Promise<ImportedDoc[]> => apiFetch(`/patients/${patientId}/documents`),
  create: (patientId: string, dto: CreateImportedDocPayload): Promise<ImportedDoc> =>
    apiFetch(`/patients/${patientId}/documents`, { method: "POST", body: JSON.stringify(dto) }),
};

// ---------- Examens ----------

export type ExamBioItem = { nom: string; valeur: string; norme: string; alerte?: boolean };

export interface ExamBio {
  id: string;
  patientId: string;
  date: string;
  labo: string;
  items: ExamBioItem[];
  imported: boolean;
  createdAt: string;
}

export interface ExamImagerie {
  id: string;
  patientId: string;
  date: string;
  type: string;
  etablissement: string;
  radiologue: string;
  conclusion: string;
  imageUrl?: string;
  imported: boolean;
  createdAt: string;
}

export interface ExamFonctionnel {
  id: string;
  patientId: string;
  date: string;
  type: string;
  professionnel: string;
  conclusion: string;
  imported: boolean;
  createdAt: string;
}

export interface ExamAutre {
  id: string;
  patientId: string;
  date: string;
  titre: string;
  auteur: string;
  description: string;
  imported: boolean;
  createdAt: string;
}

export interface ExamsAll {
  bio: ExamBio[];
  imagerie: ExamImagerie[];
  fonctionnels: ExamFonctionnel[];
  autres: ExamAutre[];
}

export const examsApi = {
  list: (patientId: string): Promise<ExamsAll> => apiFetch(`/patients/${patientId}/exams`),
};

// ---------- Rendez-vous (patient) ----------

export type RdvType = "Présentiel" | "Téléconsultation";
export type RdvStatut = "Confirmé" | "En attente" | "Annulé" | "Passé";

export interface Rdv {
  id: string;
  patientId: string;
  date: string;
  professionnel: string;
  specialite: string;
  etablissement: string;
  motif?: string;
  type: RdvType;
  statut: RdvStatut;
  lien?: string;
  origine?: "cabinet" | "en_ligne";
  motifAnnulation?: string | null;
  annulePar?: "patient" | "professionnel" | null;
  annuleLe?: string | null;
  createdAt: string;
}

/** Ce que la patiente récupérerait en annulant maintenant. */
export interface ApercuAnnulation {
  montantPayeXof: number;
  montantRembourseXof: number;
  delaiHeures: number;
  dansLeDelai: boolean;
  /** Rendez-vous en établissement : avance payée à la réservation, jamais rendue si la patiente annule. */
  avanceNonRembourseeXof?: number;
}

export interface ResultatAnnulation {
  rdv: Rdv;
  remboursement: ApercuAnnulation & { statut: "reussi" | "echoue" | null };
}

export const rdvApi = {
  list: (patientId: string): Promise<Rdv[]> => apiFetch(`/patients/${patientId}/rdv`),
  apercuAnnulation: (patientId: string, id: string): Promise<ApercuAnnulation> =>
    apiFetch(`/patients/${patientId}/rdv/${id}/annulation`),
  /** Annulation par la patiente : motif obligatoire, remboursement selon le délai. */
  annuler: (patientId: string, id: string, motif: string): Promise<ResultatAnnulation> =>
    apiFetch(`/patients/${patientId}/rdv/${id}/annuler`, {
      method: "POST",
      body: JSON.stringify({ motif }),
    }),
};

// ---------- Prise de RDV en ligne (parcours patient : créneau -> paiement) ----------

/** Seul Moov Money est proposé (Wave exclu ; Orange Money et carte retirés, la carte reviendra via Stripe). */
export type MoyenPaiement = "moov_money";
export type StatutPaiement = "en_attente" | "paye" | "echoue" | "expire";
export type PaiementStatut = "en_attente" | "reussi" | "echoue" | "rembourse";
export type BookingType = "Présentiel" | "Téléconsultation" | "Visite à domicile";

export interface RdvBookingPayload {
  creneauId: string;
  motif?: string;
  /** Créneau d'établissement : « proche » = un autre numéro paie l'avance. */
  paiementMode?: "sur_place" | "proche";
  payeurTelephone?: string;
}

/** Réservation dans un établissement, telle que la suit l'application pendant le paiement de l'avance. */
export interface ReservationAvance {
  id: string;
  statut: "avance_en_attente" | "confirme" | "expire" | "rembourse" | "annule";
  numero?: string | null;
  etablissement?: string | null;
  adresse?: string | null;
  date?: string | null;
  professionnel?: string | null;
  professionLibelle?: string | null;
  avanceXof: number;
  tarifConsultationXof?: number | null;
  resteAPayerXof: number;
  expireAt?: string | null;
}

export interface RdvBookingDraft {
  id: string;
  patientId: string;
  proId: string | null;
  professionnel: string;
  specialite: string;
  etablissement: string;
  date: string;
  type: BookingType;
  motif?: string;
  montantXof: number;
  palierTarif?: "medecine_generale" | "specialiste" | "visite_domicile";
  statutPaiement: StatutPaiement;
  expireAt?: string;
  moyensPaiement?: MoyenPaiement[];
  /** Créneau d'établissement : RDV confirmé tout de suite (pas d'avance) ou après l'avance. */
  etablissementId?: string | null;
  confirme?: boolean;
  avanceRequise?: boolean;
  avanceXof?: number;
  resteAPayerXof?: number;
  numero?: string | null;
  /** Demande de paiement de l'avance déjà envoyée par Moov Money. */
  paiement?: Paiement | null;
  reservation?: ReservationAvance;
}

export interface PayBookingPayload {
  moyenPaiement: MoyenPaiement;
  /** Numéro Moov Money à débiter (par défaut celui du compte). */
  telephonePaiement?: string;
}

export interface Paiement {
  id: string;
  reference: string;
  montantXof: number;
  moyenPaiement: MoyenPaiement;
  statut: PaiementStatut;
  message?: string | null;
  rdvBookingId?: string | null;
  abonnementId?: string | null;
  montantRembourseXof?: number | null;
  statutRemboursement?: string | null;
  rembourseLe?: string | null;
  date: string;
}

export interface PaymentReceipt {
  id: string;
  rdvId: string;
  montantXof: number;
  moyenPaiement: MoyenPaiement;
  statut: PaiementStatut;
  reference: string;
  date: string;
}

/** État d'un paiement : Moov Money reste « en_attente » jusqu'à la validation sur le téléphone. */
export interface EtatPaiementRdv {
  statut: PaiementStatut;
  paiement: Paiement;
  rdv: Rdv | null;
  recu: PaymentReceipt | null;
  /** Paiement d'une avance d'établissement : état de la réservation. */
  reservation?: ReservationAvance;
}

export const rdvBookingApi = {
  create: (patientId: string, dto: RdvBookingPayload): Promise<RdvBookingDraft> =>
    apiFetch(`/patients/${patientId}/rdv/bookings`, { method: "POST", body: JSON.stringify(dto) }),
  pay: (patientId: string, bookingId: string, dto: PayBookingPayload): Promise<EtatPaiementRdv> =>
    apiFetch(`/patients/${patientId}/rdv/bookings/${bookingId}/payer`, {
      method: "POST",
      body: JSON.stringify(dto),
    }),
  /** Suivi d'un paiement en attente (à interroger toutes les quelques secondes). */
  etat: (patientId: string, paiementId: string): Promise<EtatPaiementRdv> =>
    apiFetch(`/patients/${patientId}/paiements/${paiementId}`),
};

// ---------- Forfaits (achat et renouvellement) ----------

export interface Forfait {
  code: string;
  nom: string;
  prixXof: number;
  dureeMois: number;
  description?: string;
}

export interface Abonnement {
  id: string;
  forfaitCode: string;
  forfaitNom: string;
  prixXof: number;
  dureeMois: number;
  statut: "en_attente" | "actif" | "echoue";
  debut: string | null;
  fin: string | null;
  enCours: boolean;
  createdAt: string;
}

export interface EtatPaiementForfait {
  statut: PaiementStatut;
  paiement: Paiement;
  abonnement: Abonnement | null;
}

export const abonnementsApi = {
  list: (patientId: string): Promise<Abonnement[]> => apiFetch(`/patients/${patientId}/abonnements`),
  acheter: (
    patientId: string,
    dto: { forfait: string; moyenPaiement: MoyenPaiement; telephonePaiement?: string },
  ): Promise<EtatPaiementForfait> =>
    apiFetch(`/patients/${patientId}/abonnements`, { method: "POST", body: JSON.stringify(dto) }),
  etat: (patientId: string, paiementId: string): Promise<EtatPaiementForfait> =>
    apiFetch(`/patients/${patientId}/paiements/${paiementId}`),
};

// ---------- Référentiels (spécialités, tarifs, moyens de paiement, forfaits) ----------

export interface Referentiels {
  medecineGenerale: string;
  specialites: string[];
  tarifs: { medecine_generale: number; specialiste: number; visite_domicile: number };
  moyensPaiement: MoyenPaiement[];
  delaiAnnulationHeures: number;
  forfaits: Forfait[];
}

export const referentielsApi = {
  get: (): Promise<Referentiels> => apiFetch("/referentiels"),
};

// ---------- Nutrition ----------

export interface NutritionPrescription {
  id: string;
  patientId: string;
  regime: string;
  instructions: string;
  alimentsDeconseilles: string[];
  prescripteur: string;
  date: string;
  objectifPoids?: number;
  objectifPas?: number;
  createdAt: string;
  updatedAt: string;
}

export const nutritionApi = {
  get: async (patientId: string): Promise<NutritionPrescription | null> => {
    try {
      return await apiFetch(`/patients/${patientId}/nutrition`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },
};

// ---------- Constantes (utilisé pour le suivi du poids) ----------

export type VitalKey =
  | "poids"
  | "taille"
  | "imc"
  | "temperature"
  | "fc"
  | "tas"
  | "tad"
  | "spo2"
  | "glycemie"
  | "tour_taille"
  | "fr"
  | "perimetre_cranien";

export type VitalDataSource = "pro" | "iot" | "patient";

export interface VitalReading {
  id: string;
  patientId: string;
  key: VitalKey;
  date: string;
  valeur: number;
  source: VitalDataSource;
  auteur?: string;
  createdAt: string;
}

export interface VitalCatalogEntry {
  key: VitalKey;
  label: string;
  unite: string;
  loinc: string;
  source: VitalDataSource;
  proOnly?: boolean;
  computed?: boolean;
  normMin?: number;
  normMax?: number;
}

export const vitalsApi = {
  catalog: (): Promise<VitalCatalogEntry[]> => apiFetch("/vitals-catalog"),
  list: (patientId: string, key?: VitalKey): Promise<VitalReading[]> =>
    apiFetch(`/patients/${patientId}/vitals${key ? `?key=${key}` : ""}`),
  create: (
    patientId: string,
    dto: { key: VitalKey; date: string; valeur: number },
  ): Promise<VitalReading> =>
    apiFetch(`/patients/${patientId}/vitals`, { method: "POST", body: JSON.stringify(dto) }),
};

// ---------- Vaccinations ----------

export type VaccinType =
  | "DTP"
  | "Hépatite B"
  | "Fièvre jaune"
  | "Méningite"
  | "COVID"
  | "Rougeole"
  | "Polio"
  | "Rotavirus"
  | "Autre";

export interface Vaccin {
  id: string;
  patientId: string;
  nom: string;
  type: VaccinType;
  date: string;
  lot?: string;
  professionnel?: string;
  etablissement?: string;
  rappel?: string;
  autoDeclare: boolean;
  validatedBy?: string;
  validatedDate?: string;
  createdAt: string;
}

export interface CreateVaccinPayload {
  nom: string;
  type: VaccinType;
  date: string;
  lot?: string;
  professionnel?: string;
  etablissement?: string;
  rappel?: string;
}

export const vaccinationsApi = {
  list: (patientId: string): Promise<Vaccin[]> => apiFetch(`/patients/${patientId}/vaccinations`),
  create: (patientId: string, dto: CreateVaccinPayload): Promise<Vaccin> =>
    apiFetch(`/patients/${patientId}/vaccinations`, { method: "POST", body: JSON.stringify(dto) }),
};

// ---------- Assurances ----------

export type AssuranceType = "privee" | "mutuelle" | "cmu" | "employeur" | "voyage" | "autre";
export type AssuranceStatut = "actif" | "expire" | "renouvellement";

export type TauxCategories = Partial<{
  consultation_g: number;
  consultation_s: number;
  hospi: number;
  medic: number;
  bio: number;
  imagerie: number;
  dentaire: number;
  optique: number;
  maternite: number;
}>;

export interface Assurance {
  id: string;
  patientId: string;
  type: AssuranceType;
  organisme: string;
  numAdherent: string;
  numCarte?: string;
  dateDebut: string;
  dateFin: string;
  statut: AssuranceStatut;
  tauxGeneral: number;
  plafondXof?: number;
  tauxCategories?: TauxCategories;
  contactTel: string;
  contactEmail?: string;
  agence?: string;
  beneficiaires: string[];
  masquePour: string[];
  validatedBy?: string;
  validatedDate?: string;
  createdAt: string;
}

export interface CreateAssurancePayload {
  type: AssuranceType;
  organisme: string;
  numAdherent: string;
  numCarte?: string;
  dateDebut: string;
  dateFin: string;
  tauxGeneral: number;
  plafondXof?: number;
  tauxCategories?: TauxCategories;
  contactTel: string;
  contactEmail?: string;
  agence?: string;
}

export const assurancesApi = {
  list: (patientId: string): Promise<Assurance[]> => apiFetch(`/patients/${patientId}/assurances`),
  create: (patientId: string, dto: CreateAssurancePayload): Promise<Assurance> =>
    apiFetch(`/patients/${patientId}/assurances`, { method: "POST", body: JSON.stringify(dto) }),
};

// ---------- Journal d'accès ----------

export interface AuditLogEntry {
  id: string;
  patientId?: string;
  acteur: string;
  acteurRole: "patient" | "pro" | "admin" | "systeme" | "client_api";
  action: string;
  ressource: string;
  ip?: string;
  resultat: "succes" | "echec";
  createdAt: string;
}

export const journalApi = {
  list: (patientId: string): Promise<AuditLogEntry[]> => apiFetch(`/patients/${patientId}/journal`),
};

// ---------- Famille ----------

export type FamilyRelation = "Enfant" | "Parent" | "Conjoint";
export type FamilyRole = "tuteur" | "aidant" | "urgence";

export interface FamilyMember {
  id: string;
  patientId: string;
  prenom: string;
  nom: string;
  relation: FamilyRelation;
  role: FamilyRole;
  dateNaissance: string;
  statut: "actif" | "en_attente";
  psmId?: string;
  createdAt: string;
}

export interface CreateFamilyMemberPayload {
  prenom: string;
  nom: string;
  relation: FamilyRelation;
  role: FamilyRole;
  dateNaissance: string;
}

export const familyApi = {
  list: (patientId: string): Promise<FamilyMember[]> => apiFetch(`/patients/${patientId}/family`),
  create: (patientId: string, dto: CreateFamilyMemberPayload): Promise<FamilyMember> =>
    apiFetch(`/patients/${patientId}/family`, { method: "POST", body: JSON.stringify(dto) }),
  remove: (patientId: string, id: string): Promise<void> =>
    apiFetch(`/patients/${patientId}/family/${id}`, { method: "DELETE" }),
};

// ---------- Contacts d'urgence ----------

export interface ContactUrgence {
  id: string;
  patientId: string;
  prenom: string;
  nom: string;
  lien: string;
  tel: string;
  tel2?: string;
  email?: string;
  visibilite: "tous_soignants" | "urgence_uniquement";
  createdAt: string;
}

export interface CreateContactUrgencePayload {
  prenom: string;
  nom: string;
  lien: string;
  tel: string;
  tel2?: string;
  email?: string;
  visibilite?: "tous_soignants" | "urgence_uniquement";
}

export const emergencyContactsApi = {
  list: (patientId: string): Promise<ContactUrgence[]> =>
    apiFetch(`/patients/${patientId}/contacts-urgence`),
  create: (patientId: string, dto: CreateContactUrgencePayload): Promise<ContactUrgence> =>
    apiFetch(`/patients/${patientId}/contacts-urgence`, { method: "POST", body: JSON.stringify(dto) }),
  updateVisibilite: (
    patientId: string,
    id: string,
    visibilite: ContactUrgence["visibilite"],
  ): Promise<ContactUrgence> =>
    apiFetch(`/patients/${patientId}/contacts-urgence/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ visibilite }),
    }),
  remove: (patientId: string, id: string): Promise<void> =>
    apiFetch(`/patients/${patientId}/contacts-urgence/${id}`, { method: "DELETE" }),
};

// ---------- Médicaments auto-déclarés ----------

export interface AutoDeclaredMedicament {
  id: string;
  patientId: string;
  nom: string;
  dosage: string;
  motif?: string;
  dateDebut: string;
  dateFin?: string;
  autoDeclare: boolean;
  validatedBy?: string;
  validatedDate?: string;
  createdAt: string;
}

export interface CreateAutoDeclaredMedicamentPayload {
  nom: string;
  dosage: string;
  motif?: string;
  dateDebut: string;
  dateFin?: string;
}

export const medicamentsApi = {
  list: (patientId: string): Promise<AutoDeclaredMedicament[]> =>
    apiFetch(`/patients/${patientId}/medicaments`),
  create: (
    patientId: string,
    dto: CreateAutoDeclaredMedicamentPayload,
  ): Promise<AutoDeclaredMedicament> =>
    apiFetch(`/patients/${patientId}/medicaments`, { method: "POST", body: JSON.stringify(dto) }),
};

// ---------- Santé mentale (lecture seule côté patient) ----------

export type EchelleSanteMentale = "PHQ-9" | "GAD-7" | "MADRS" | "GAF" | "Autre";
export type TypeEntretienSanteMentale = "Initial" | "Suivi" | "Urgence psychiatrique" | "Crise";
export type NiveauRisqueSanteMentale = "Faible" | "Modéré" | "Élevé";

export interface EvaluationSanteMentale {
  id: string;
  patientId: string;
  date: string;
  source: "interne" | "externe";
  professionnel?: string;
  programmeNom?: string;
  type: EchelleSanteMentale;
  score?: number;
  scoreMax?: number;
  typeEntretien?: TypeEntretienSanteMentale;
  niveauRisque?: NiveauRisqueSanteMentale;
  notes?: string;
  createdAt: string;
}

export const santeMentaleApi = {
  list: (patientId: string): Promise<EvaluationSanteMentale[]> =>
    apiFetch(`/patients/${patientId}/sante-mentale`),
};
