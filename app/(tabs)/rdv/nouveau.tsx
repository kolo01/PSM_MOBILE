import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Home as HomeIcon,
  MapPin,
  Receipt,
  Search,
  Smartphone,
  Stethoscope,
  Video,
} from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ActivityIndicator, Button, Checkbox, RadioButton, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { Select } from "@/components/ui/select";
import { usePatient } from "@/hooks/use-patient";
import {
  fetchCreneauxDisponibles,
  searchPros,
  VILLES_CI,
  type CreneauType,
  type ProSearchResult,
} from "@/lib/api/annuaire";
import { ApiError } from "@/lib/api-client";
import {
  rdvBookingApi,
  referentielsApi,
  type EtatPaiementRdv,
  type MoyenPaiement,
  type RdvBookingDraft,
} from "@/lib/api/dossier";
import { MEDECINE_GENERALE, SPECIALITES } from "@/lib/constants";
import { fmtDateHeure, fmtFcfa, LIBELLE_MOYEN_PAIEMENT } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";

const STEPS = ["Rechercher un professionnel", "Choisir un créneau", "Confirmer et payer", "Confirmation"];

const CRENEAU_ICON = {
  Présentiel: MapPin,
  Téléconsultation: Video,
  "Visite à domicile": HomeIcon,
} as const;

type TypeMedecin = "generaliste" | "specialiste";

/** Téléconsultation en tête et mise en avant (demande Moov du 11/11/2026). */
const MODES: { value: CreneauType | null; label: string; Icon: typeof Video }[] = [
  { value: "Téléconsultation", label: "Téléconsultation", Icon: Video },
  { value: "Présentiel", label: "Au cabinet", Icon: MapPin },
  { value: "Visite à domicile", label: "À domicile", Icon: HomeIcon },
  { value: null, label: "Peu importe", Icon: CalendarDays },
];

const PALIERS: Record<NonNullable<RdvBookingDraft["palierTarif"]>, string> = {
  medecine_generale: "Médecine générale",
  specialiste: "Spécialiste",
  visite_domicile: "Visite à domicile",
};

export default function NouveauRdvScreen() {
  const router = useRouter();
  const { data: currentPatient } = usePatient();
  const patientId = currentPatient?.id ?? "";
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);

  const { data: referentiels } = useQuery({ queryKey: ["referentiels"], queryFn: referentielsApi.get, staleTime: 5 * 60_000 });
  const specialites = referentiels?.specialites ?? [...SPECIALITES];

  // Écran 1
  const [typeMedecin, setTypeMedecin] = useState<TypeMedecin>("generaliste");
  const [mode, setMode] = useState<CreneauType | null>(null);
  const [specialite, setSpecialite] = useState("");
  const [ville, setVille] = useState("");
  const [etablissement, setEtablissement] = useState("");
  const [nomPro, setNomPro] = useState("");
  const [results, setResults] = useState<ProSearchResult[] | null>(null);
  const [selectedPro, setSelectedPro] = useState<ProSearchResult | null>(null);

  const searchMutation = useMutation({
    mutationFn: () =>
      searchPros({
        specialite: typeMedecin === "generaliste" ? MEDECINE_GENERALE : specialite,
        ville,
        etablissement,
        nom: nomPro,
        type: mode ?? undefined,
      }),
    onSuccess: setResults,
    onError: () => Toast.show({ type: "error", text1: "Échec de la recherche" }),
  });

  // Écran 2
  const { data: tousCreneaux = [], isFetching: loadingCreneaux } = useQuery({
    queryKey: ["creneaux", selectedPro?.id],
    queryFn: () => fetchCreneauxDisponibles(selectedPro!.id),
    enabled: !!selectedPro,
  });
  const creneaux = mode ? tousCreneaux.filter((c) => c.type === mode) : tousCreneaux;
  const [creneauId, setCreneauId] = useState("");
  const [motif, setMotif] = useState("");

  // Écran 3
  const [booking, setBooking] = useState<RdvBookingDraft | null>(null);
  const [moyenPaiement, setMoyenPaiement] = useState<MoyenPaiement>("moov_money");
  const [numeroMoov, setNumeroMoov] = useState("");
  const [confirmChecked, setConfirmChecked] = useState(false);
  const moyens: MoyenPaiement[] = booking?.moyensPaiement?.length ? booking.moyensPaiement : ["moov_money"];
  const numeroMoovValide = /^(\+?225)?\s*0\d([\s.-]?\d{2}){4}$/.test(numeroMoov.trim());

  useEffect(() => {
    if (currentPatient?.telephone && !numeroMoov) setNumeroMoov(currentPatient.telephone);
  }, [currentPatient?.telephone, numeroMoov]);

  const bookMutation = useMutation({
    mutationFn: () => rdvBookingApi.create(patientId, { creneauId, motif: motif || undefined }),
    onSuccess: (draft) => {
      setBooking(draft);
      setMoyenPaiement(draft.moyensPaiement?.[0] ?? "moov_money");
      setPaiementId(null);
      setStep(3);
    },
    onError: () => Toast.show({ type: "error", text1: "Ce créneau n'est plus disponible" }),
  });

  // Écran 4
  const [receiptRef, setReceiptRef] = useState<string | null>(null);
  // Moov Money : la patiente valide sur son téléphone ; l'application suit l'état du paiement.
  const [paiementId, setPaiementId] = useState<string | null>(null);

  const traiterEtat = (etat: EtatPaiementRdv) => {
    if (etat.statut === "reussi" && etat.recu) {
      setPaiementId(null);
      setReceiptRef(etat.recu.reference);
      queryClient.invalidateQueries({ queryKey: ["rdv", patientId] });
      setStep(4);
    } else if (etat.statut === "echoue") {
      setPaiementId(null);
      Toast.show({ type: "error", text1: "Paiement non abouti", text2: etat.paiement.message ?? "Vous pouvez réessayer." });
    } else if (etat.statut === "rembourse") {
      setPaiementId(null);
      Toast.show({ type: "info", text1: "Créneau repris entre-temps", text2: "Votre paiement vous est remboursé." });
    } else {
      setPaiementId(etat.paiement.id);
    }
  };

  const payMutation = useMutation({
    mutationFn: () =>
      rdvBookingApi.pay(patientId, booking!.id, {
        moyenPaiement,
        telephonePaiement: moyenPaiement === "moov_money" ? numeroMoov.trim() : undefined,
      }),
    onSuccess: traiterEtat,
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec du paiement — réessayez" }),
  });

  const { data: suivi } = useQuery({
    queryKey: ["paiement", paiementId],
    queryFn: () => rdvBookingApi.etat(patientId, paiementId!),
    enabled: !!paiementId,
    refetchInterval: 3000,
  });
  useEffect(() => {
    if (suivi && paiementId && suivi.paiement.id === paiementId && suivi.statut !== "en_attente") traiterEtat(suivi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suivi]);

  if (!currentPatient) return null;

  return (
    <Screen>
      <PressableScale
        style={styles.backRow}
        onPress={() => (step === 1 ? router.back() : setStep(step - 1))}
      >
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>

      <View style={styles.titleRow}>
        <CalendarDays size={22} color={colors.primary} />
        <Text style={styles.title}>Prendre un rendez-vous</Text>
      </View>

      <View style={styles.stepsRow}>
        {STEPS.map((s, i) => (
          <Badge
            key={s}
            label={`${i + 1}. ${s}`}
            variant={i + 1 === step ? "default" : i + 1 < step ? "secondary" : "outline"}
          />
        ))}
      </View>

      {step === 1 && (
        <View style={styles.card}>
          <Text style={styles.label}>Mode de consultation</Text>
          <View style={styles.chipsRow}>
            {MODES.map(({ value, label, Icon }) => {
              const actif = mode === value;
              const tele = value === "Téléconsultation";
              return (
                <PressableScale
                  key={label}
                  onPress={() => setMode(value)}
                  style={[styles.chip, tele && styles.chipTele, actif && styles.chipActive]}
                >
                  <Icon size={14} color={actif ? "#fff" : tele ? colors.primary : colors.foreground} />
                  <Text style={[styles.chipText, tele && styles.chipTextTele, actif && styles.chipTextActive]}>{label}</Text>
                </PressableScale>
              );
            })}
          </View>
          {mode === "Téléconsultation" && (
            <Text style={styles.cardMetaSmall}>Consultez depuis chez vous, en vidéo : le lien vous est envoyé avant le rendez-vous.</Text>
          )}

          <Text style={styles.label}>Type de médecin *</Text>
          <View style={styles.chipsRow}>
            {([
              { value: "generaliste", label: MEDECINE_GENERALE },
              { value: "specialiste", label: "Spécialiste" },
            ] as const).map((t) => {
              const actif = typeMedecin === t.value;
              return (
                <PressableScale
                  key={t.value}
                  onPress={() => setTypeMedecin(t.value)}
                  style={[styles.chip, actif && styles.chipActive]}
                >
                  <Stethoscope size={14} color={actif ? "#fff" : colors.foreground} />
                  <Text style={[styles.chipText, actif && styles.chipTextActive]}>{t.label}</Text>
                </PressableScale>
              );
            })}
          </View>
          {typeMedecin === "specialiste" && (
            <Select
              label="Spécialité *"
              value={specialite}
              placeholder="Choisir une spécialité"
              options={specialites}
              onChange={setSpecialite}
            />
          )}
          <Select
            label={mode === "Téléconsultation" ? "Ville / région (facultatif)" : "Ville / région *"}
            value={ville}
            placeholder="Choisir une ville"
            options={VILLES_CI}
            onChange={setVille}
          />
          <TextInput
            mode="outlined"
            label="Établissement"
            value={etablissement}
            onChangeText={setEtablissement}
            placeholder="Laisser vide si exercice libéral"
          />
          <TextInput
            mode="outlined"
            label="Nom du professionnel"
            value={nomPro}
            onChangeText={setNomPro}
            placeholder="Recherche optionnelle"
          />
          <Button
            mode="contained"
            buttonColor={colors.primary}
            icon={() => <Search size={16} color="#fff" />}
            disabled={
              (typeMedecin === "specialiste" && !specialite) ||
              (!ville && mode !== "Téléconsultation") ||
              searchMutation.isPending
            }
            loading={searchMutation.isPending}
            onPress={() => searchMutation.mutate()}
          >
            Rechercher
          </Button>

          {results && (
            <View style={styles.list}>
              {results.length === 0 && (
                <Text style={styles.emptyText}>Aucun professionnel vérifié ne correspond à ces critères.</Text>
              )}
              {results.map((p) => (
                <View key={p.id} style={styles.proRow}>
                  <View style={styles.flex1}>
                    <View style={styles.rowGap}>
                      <Text style={styles.proName}>{p.nom}</Text>
                      {p.verifie && <BadgeCheck size={14} color={colors.primary} />}
                    </View>
                    <Text style={styles.cardMetaSmall}>{p.specialite}</Text>
                    <Text style={styles.cardMetaSmall}>
                      {p.etablissement ?? "Exercice libéral"} · {p.ville}
                    </Text>
                    {p.typesDisponibles?.includes("Téléconsultation") && (
                      <View style={[styles.rowGap, { marginTop: 4 }]}>
                        <Video size={12} color={colors.primary} />
                        <Text style={styles.teleText}>Téléconsultation disponible</Text>
                      </View>
                    )}
                  </View>
                  <Button
                    mode="contained"
                    buttonColor={colors.primary}
                    compact
                    onPress={() => {
                      setSelectedPro(p);
                      setCreneauId("");
                      setStep(2);
                    }}
                  >
                    Créneaux
                  </Button>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {step === 2 && selectedPro && (
        <View style={styles.card}>
          <Text style={styles.proName}>{selectedPro.nom}</Text>
          <Text style={styles.cardMetaSmall}>
            {selectedPro.specialite} · {selectedPro.etablissement ?? "Exercice libéral"}
          </Text>

          <Text style={styles.label}>Date et heure *</Text>
          {loadingCreneaux && <Text style={styles.emptyText}>Chargement des créneaux…</Text>}
          {!loadingCreneaux && creneaux.length === 0 && (
            <Text style={styles.emptyText}>
              {mode
                ? `Aucun créneau « ${MODES.find((m) => m.value === mode)?.label} » disponible pour ce professionnel actuellement.`
                : "Aucun créneau disponible pour ce professionnel actuellement."}
            </Text>
          )}
          <View style={styles.creneauxGrid}>
            {creneaux.map((c) => {
              const Icon = CRENEAU_ICON[c.type];
              const active = creneauId === c.id;
              return (
                <PressableScale
                  key={c.id}
                  onPress={() => setCreneauId(c.id)}
                  style={[styles.creneauItem, active && styles.creneauItemActive]}
                >
                  <Text style={styles.creneauDate}>{fmtDateHeure(c.date)}</Text>
                  <View style={styles.rowGap}>
                    <Icon size={12} color={colors.mutedForeground} />
                    <Text style={styles.cardMetaSmall}>
                      {c.type} · {c.dureeMin} min
                    </Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>

          <TextInput
            mode="outlined"
            label="Motif du rendez-vous"
            value={motif}
            onChangeText={(v) => setMotif(v.slice(0, 200))}
            placeholder="Suivi, renouvellement d'ordonnance, examen..."
            multiline
          />
          <Text style={styles.charCount}>{motif.length}/200</Text>

          <Button
            mode="contained"
            buttonColor={colors.primary}
            disabled={!creneauId || bookMutation.isPending}
            loading={bookMutation.isPending}
            onPress={() => bookMutation.mutate()}
          >
            Continuer
          </Button>
        </View>
      )}

      {step === 3 && booking && (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Récapitulatif</Text>
          <View style={styles.recapBox}>
            <Text style={styles.proName}>
              {booking.specialite} · {booking.professionnel}
            </Text>
            <Text style={styles.cardMetaSmall}>{booking.etablissement}</Text>
            <Text style={styles.dateText}>{fmtDateHeure(booking.date)}</Text>
            <Text style={styles.cardMetaSmall}>{booking.type}</Text>
            {booking.motif && <Text style={styles.cardMetaSmall}>Motif : {booking.motif}</Text>}
          </View>

          <View style={styles.montantRow}>
            <View style={styles.flex1}>
              <Text style={styles.montantLabel}>Frais de mise en relation</Text>
              {booking.palierTarif && <Text style={styles.cardMetaSmall}>{PALIERS[booking.palierTarif]}</Text>}
            </View>
            <Text style={styles.montantValue}>{fmtFcfa(booking.montantXof)}</Text>
          </View>
          {referentiels && (
            <Text style={styles.cardMetaSmall}>
              Annulation : remboursement intégral jusqu'à {referentiels.delaiAnnulationHeures} h avant le rendez-vous
              (motif demandé), aucun remboursement ensuite. Si le médecin annule, vous êtes remboursée intégralement.
            </Text>
          )}

          {paiementId ? (
            <View style={styles.attenteBox}>
              <ActivityIndicator color={colors.primary} />
              <Smartphone size={28} color={colors.primary} />
              <Text style={styles.confirmText}>Validez le paiement sur votre téléphone</Text>
              <Text style={[styles.cardMetaSmall, { textAlign: "center" }]}>
                Une demande de {fmtFcfa(booking.montantXof)} a été envoyée au {numeroMoov}. Composez votre code secret
                Moov Money pour l'accepter. Cette page se met à jour toute seule.
              </Text>
              <Button mode="text" onPress={() => setPaiementId(null)}>
                Changer de moyen de paiement
              </Button>
            </View>
          ) : (
            <>
              <Text style={styles.label}>Moyen de paiement *</Text>
              <RadioButton.Group onValueChange={(v) => setMoyenPaiement(v as MoyenPaiement)} value={moyenPaiement}>
                {moyens.map((m) => (
                  <PressableScale key={m} style={styles.radioRow} onPress={() => setMoyenPaiement(m)}>
                    <RadioButton value={m} color={colors.primary} />
                    <Text style={styles.flex1}>{LIBELLE_MOYEN_PAIEMENT[m]}</Text>
                    {m === "moov_money" && moyens.length > 1 && <Badge variant="secondary" label="Par défaut" />}
                  </PressableScale>
                ))}
              </RadioButton.Group>
              {moyenPaiement === "moov_money" && (
                <TextInput
                  mode="outlined"
                  label="Numéro Moov Money à débiter *"
                  value={numeroMoov}
                  onChangeText={setNumeroMoov}
                  keyboardType="phone-pad"
                  error={!!numeroMoov && !numeroMoovValide}
                />
              )}

              <PressableScale style={styles.checkboxRow} onPress={() => setConfirmChecked((v) => !v)}>
                <Checkbox status={confirmChecked ? "checked" : "unchecked"} color={colors.primary} />
                <Text style={styles.flex1}>Je confirme ce rendez-vous</Text>
              </PressableScale>

              <Button
                mode="contained"
                buttonColor={colors.primary}
                disabled={!confirmChecked || payMutation.isPending || (moyenPaiement === "moov_money" && !numeroMoovValide)}
                loading={payMutation.isPending}
                onPress={() => payMutation.mutate()}
              >
                Confirmer et payer {fmtFcfa(booking.montantXof)}
              </Button>
            </>
          )}
        </View>
      )}

      {step === 4 && booking && (
        <View style={[styles.card, styles.centerCard]}>
          <CheckCircle2 size={48} color={colors.success} />
          <Text style={styles.confirmText}>
            Votre rendez-vous est confirmé le {fmtDateHeure(booking.date)} avec {booking.professionnel}.
          </Text>
          {receiptRef && (
            <View style={styles.rowGap}>
              <Receipt size={14} color={colors.mutedForeground} />
              <Text style={styles.cardMetaSmall}>Reçu {receiptRef} disponible dans l'historique</Text>
            </View>
          )}
          <Button mode="contained" buttonColor={colors.primary} onPress={() => router.replace("/(tabs)/rdv")}>
            Voir mes rendez-vous
          </Button>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -spacing.sm },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 20, fontWeight: "700" },
  stepsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerCard: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.xxl },
  list: { gap: spacing.sm },
  proRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  flex1: { flex: 1 },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 6 },
  proName: { fontWeight: "600", fontSize: 15 },
  cardMetaSmall: { fontSize: 12, color: colors.mutedForeground },
  emptyText: { fontSize: 13, color: colors.mutedForeground, textAlign: "center", paddingVertical: spacing.md },
  label: { fontSize: 12, fontWeight: "600" },
  creneauxGrid: { gap: spacing.sm },
  creneauItem: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  creneauItemActive: { borderColor: colors.primary, backgroundColor: "rgba(192,0,12,0.05)" },
  creneauDate: { fontWeight: "600", fontSize: 13, marginBottom: 4 },
  charCount: { fontSize: 11, color: colors.mutedForeground, textAlign: "right" },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase" },
  recapBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 4,
  },
  dateText: { fontWeight: "600", fontSize: 13 },
  montantRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  montantLabel: { fontSize: 13, fontWeight: "500" },
  montantValue: { fontSize: 18, fontWeight: "700" },
  radioRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: 4 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipTele: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: "rgba(192,0,12,0.05)" },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: "500" },
  chipTextTele: { color: colors.primary, fontWeight: "700" },
  chipTextActive: { color: "#fff" },
  teleText: { fontSize: 12, color: colors.primary, fontWeight: "600" },
  attenteBox: {
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  confirmText: { textAlign: "center", fontSize: 15, fontWeight: "600" },
});
