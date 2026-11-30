import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ChevronLeft, Clock, ShieldCheck, ShieldOff } from "lucide-react-native";
import { Alert, StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Button, Text, TextInput } from "react-native-paper";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { Select } from "@/components/ui/select";
import { usePatient } from "@/hooks/use-patient";
import {
  Consent,
  ConsentStatut,
  ConsentType,
  CreateConsentPayload,
  consentsApi,
} from "@/lib/api/dossier";
import { colors, radius, spacing } from "@/theme";

const TYPE_LABELS: Record<ConsentType, string> = {
  ponctuel: "Ponctuel",
  suivi: "Suivi",
  urgence: "Urgence",
  protocole: "Protocole",
};
const TYPE_OPTIONS = Object.values(TYPE_LABELS);

// Sections d'un consentement (alignées sur ProAccessService::SECTIONS côté API).
// « Mon accompagnement » : section protégée, jamais cochée par défaut ni ouverte par le médecin traitant ou l'urgence.
const SECTION_OPTIONS = ["Consultations", "Ordonnances", "Examens", "Vaccinations", "Constantes", "Antécédents", "Documents", "Grossesse", "Santé mentale", "Mon accompagnement"];

const STATUT_LABELS: Record<ConsentStatut, { label: string; variant: "success" | "warning" | "outline" }> = {
  actif: { label: "Actif", variant: "success" },
  en_attente: { label: "En attente d'inscription", variant: "warning" },
  revoque: { label: "Révoqué", variant: "outline" },
  expire: { label: "Expiré", variant: "warning" },
};

const emptyForm = {
  typeLabel: TYPE_LABELS.ponctuel,
  beneficiaireEmail: "",
  sections: [] as string[],
  dateDebut: "",
  dateFin: "",
};

export default function AccesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: currentPatient } = usePatient();
  const patientId = currentPatient?.id ?? "";
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const {
    data: consents = [],
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["consents", patientId],
    queryFn: () => consentsApi.list(patientId),
    enabled: !!patientId,
  });

  const createMutation = useMutation({
    mutationFn: (dto: CreateConsentPayload) => consentsApi.create(patientId, dto),
    onSuccess: (created: Consent) => {
      queryClient.setQueryData<Consent[]>(["consents", patientId], (prev = []) => [created, ...prev]);
      Toast.show({
        type: "success",
        text1: created.statut === "en_attente" ? "Invitation envoyée par email" : "Accès accordé",
        text2:
          created.statut === "en_attente"
            ? "Actif dès que ce professionnel aura créé son compte."
            : undefined,
      });
      setForm(emptyForm);
      setShowForm(false);
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de l'octroi d'accès" }),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => consentsApi.revoke(patientId, id),
    onSuccess: (updated: Consent) => {
      queryClient.setQueryData<Consent[]>(["consents", patientId], (prev = []) =>
        (prev ?? []).map((c) => (c.id === updated.id ? updated : c)),
      );
      Toast.show({ type: "success", text1: "Accès révoqué", text2: "La coupure est immédiate." });
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de la révocation" }),
  });

  if (!currentPatient) return null;

  const toggleSection = (s: string) =>
    setForm((f) => ({
      ...f,
      sections: f.sections.includes(s) ? f.sections.filter((x) => x !== s) : [...f.sections, s],
    }));

  const confirmRevoke = (c: Consent) => {
    Alert.alert(
      `Révoquer l'accès de ${c.beneficiaire ?? c.beneficiaireEmail} ?`,
      "L'accès sera immédiatement coupé. Cette action sera tracée dans votre journal.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Confirmer", style: "destructive", onPress: () => revokeMutation.mutate(c.id) },
      ],
    );
  };

  const canSubmit =
    /\S+@\S+\.\S+/.test(form.beneficiaireEmail) &&
    form.sections.length > 0 &&
    !!form.dateDebut.trim() &&
    !!form.dateFin.trim();

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <PressableScale style={styles.backRow} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>

      <View style={styles.titleRow}>
        <ShieldCheck size={22} color={colors.primary} />
        <Text style={styles.title}>Mes accès</Text>
      </View>
      <Button mode="outlined" onPress={() => router.push("/(tabs)/partage" as never)}>
        Partager par QR code · accès d&apos;urgence
      </Button>
      <Text style={styles.subtitle}>
        Vous décidez qui accède à quelles parties de votre dossier, et pour combien de temps.
        L'accès est réservé aux professionnels de santé — désignés par leur email.
      </Text>

      <View style={styles.list}>
        {consents.map((c) => {
          const statut = STATUT_LABELS[c.statut];
          const pending = c.statut === "en_attente";
          return (
            <View key={c.id} style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.flex1}>
                  <Text style={styles.cardTitle}>{c.beneficiaire ?? c.beneficiaireEmail}</Text>
                  <Text style={styles.cardMetaSmall}>
                    {pending ? c.beneficiaireEmail : `${c.role} · ${c.etablissement}`}
                  </Text>
                </View>
                <Badge variant={statut.variant} label={statut.label} />
              </View>
              {pending && (
                <View style={styles.pendingRow}>
                  <Clock size={12} color={colors.warning} />
                  <Text style={styles.pendingText}>
                    Ce professionnel n'a pas encore de compte PSM — invitation envoyée par email,
                    l'accès s'activera automatiquement à son inscription.
                  </Text>
                </View>
              )}
              <View style={styles.chipsRow}>
                <Badge variant="outline" label={TYPE_LABELS[c.type]} />
                {c.sections.map((s) => (
                  <Badge key={s} variant="secondary" label={s} />
                ))}
              </View>
              <Text style={styles.cardMetaSmall}>
                Du {c.dateDebut} au {c.dateFin}
              </Text>
              {(c.statut === "actif" || pending) && (
                <Button
                  mode="outlined"
                  textColor={colors.destructive}
                  style={styles.revokeBtn}
                  icon={() => <ShieldOff size={16} color={colors.destructive} />}
                  onPress={() => confirmRevoke(c)}
                >
                  Révoquer
                </Button>
              )}
            </View>
          );
        })}
        {consents.length === 0 && <Text style={styles.emptyText}>Aucun accès accordé pour l'instant.</Text>}
      </View>

      {showForm ? (
        <Animated.View style={styles.card} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
          <Text style={styles.sectionLabel}>Nouvel accès</Text>
          <TextInput
            mode="outlined"
            label="Email du professionnel"
            value={form.beneficiaireEmail}
            onChangeText={(v) => setForm((f) => ({ ...f, beneficiaireEmail: v }))}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Text style={styles.fieldLabel}>
            S'il n'a pas encore de compte PSM, il recevra un email et l'accès s'activera dès son
            inscription.
          </Text>
          <Select
            label="Type d'accès"
            value={form.typeLabel}
            options={TYPE_OPTIONS}
            onChange={(v) => setForm((f) => ({ ...f, typeLabel: v }))}
          />
          <Text style={styles.fieldLabel}>Sections visibles</Text>
          <View style={styles.chipsRow}>
            {SECTION_OPTIONS.map((s) => (
              <PressableScale key={s} onPress={() => toggleSection(s)}>
                <Badge variant={form.sections.includes(s) ? "default" : "outline"} label={s} />
              </PressableScale>
            ))}
          </View>
          <TextInput
            mode="outlined"
            label="Date de début"
            value={form.dateDebut}
            onChangeText={(v) => setForm((f) => ({ ...f, dateDebut: v }))}
            placeholder="AAAA-MM-JJ"
          />
          <TextInput
            mode="outlined"
            label="Date de fin"
            value={form.dateFin}
            onChangeText={(v) => setForm((f) => ({ ...f, dateFin: v }))}
            placeholder="AAAA-MM-JJ"
          />
          <View style={styles.formActions}>
            <Button mode="outlined" style={styles.flex1} onPress={() => setShowForm(false)}>
              Annuler
            </Button>
            <Button
              mode="contained"
              buttonColor={colors.primary}
              style={styles.flex1}
              loading={createMutation.isPending}
              disabled={!canSubmit || createMutation.isPending}
              onPress={() => {
                const type = (Object.keys(TYPE_LABELS) as ConsentType[]).find(
                  (k) => TYPE_LABELS[k] === form.typeLabel,
                )!;
                createMutation.mutate({
                  beneficiaireEmail: form.beneficiaireEmail.trim(),
                  type,
                  sections: form.sections,
                  dateDebut: form.dateDebut.trim(),
                  dateFin: form.dateFin.trim(),
                });
              }}
            >
              Accorder l'accès
            </Button>
          </View>
        </Animated.View>
      ) : (
        <Button mode="outlined" style={styles.outlineBtn} onPress={() => setShowForm(true)}>
          Accorder un nouvel accès
        </Button>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -spacing.sm },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 20, fontWeight: "700" },
  subtitle: { fontSize: 13, color: colors.mutedForeground },
  list: { gap: spacing.md },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  flex1: { flex: 1 },
  cardTitle: { fontWeight: "600", fontSize: 15 },
  cardMetaSmall: { fontSize: 12, color: colors.mutedForeground },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  fieldLabel: { fontSize: 12, color: colors.mutedForeground, marginTop: spacing.xs },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase" },
  formActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  outlineBtn: { borderColor: colors.border },
  revokeBtn: { borderColor: colors.destructive, alignSelf: "flex-start" },
  emptyText: { fontSize: 13, color: colors.mutedForeground },
  pendingRow: { flexDirection: "row", gap: 6, alignItems: "flex-start", backgroundColor: colors.muted, borderRadius: radius.md, padding: spacing.sm },
  pendingText: { fontSize: 11, color: colors.mutedForeground, flex: 1 },
});
