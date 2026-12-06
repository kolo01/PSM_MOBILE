import { useState } from "react";
import { QrCode } from "@/components/ui/qr-code";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ChevronLeft, Pill, Plus } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Button, Text, TextInput } from "react-native-paper";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { usePatient } from "@/hooks/use-patient";
import {
  AutoDeclaredMedicament,
  CreateAutoDeclaredMedicamentPayload,
  documentsApi,
  medicamentsApi,
  ordonnancesApi,
} from "@/lib/api/dossier";
import { colors, radius, spacing } from "@/theme";
import { ImportDocButton } from "@/components/ui/import-doc";

import { fmtDate } from "@/lib/format";
import { useHorsLigne } from "@/lib/reseau";
import { annoncerMiseEnAttente, envoyerOuGarder, estEnAttente } from "@/lib/saisies-hors-ligne";
export default function OrdonnancesScreen() {
  const router = useRouter();
  const { data: currentPatient } = usePatient();
  const patientId = currentPatient?.id ?? "";

  const { data: ordonnances = [], refetch, isRefetching } = useQuery({
    queryKey: ["ordonnances", patientId],
    queryFn: () => ordonnancesApi.list(patientId),
    enabled: !!patientId,
  });
  const { data: importedDocs = [] } = useQuery({
    queryKey: ["documents", patientId],
    queryFn: () => documentsApi.list(patientId),
    enabled: !!patientId,
  });

  if (!currentPatient) return null;

  const importedOrdonnances = importedDocs.filter((d) => d.type === "ordonnance");

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <PressableScale style={styles.backRow} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>

      <View style={styles.titleRow}>
        <Pill size={22} color={colors.primary} />
        <Text style={styles.title}>Ordonnances</Text>
      </View>
      <ImportDocButton defaultType="ordonnance" />

      <View style={styles.list}>
        {ordonnances.map((o) => (
          <View key={o.id} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{o.prescripteur}</Text>
              <Text style={styles.dateText}>{fmtDate(o.date)}</Text>
            </View>
            {o.code ? (
              <View style={{ alignItems: "center", gap: 4 }}>
                <QrCode value={o.code} size={120} />
                <Text style={styles.dateText}>Code pharmacie : {o.code}</Text>
                <Badge
                  variant={o.delivreeLe ? "success" : "outline"}
                  label={o.delivreeLe ? `Délivrée le ${new Date(o.delivreeLe).toLocaleDateString("fr-FR")}` : "Non délivrée — à présenter en pharmacie"}
                />
              </View>
            ) : null}
            <View style={styles.medList}>
              {o.medicaments.map((m, i) => (
                <View key={`${o.id}-${i}`} style={styles.medRow}>
                  <Text style={styles.medNom}>{m.nom}</Text>
                  <Text style={styles.medDetail}>
                    {m.posologie} · {m.duree}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        {importedOrdonnances.map((d) => (
          <View key={d.id} style={styles.importedCard}>
            <Text style={styles.cardTitle}>{d.praticien || "Ordonnance importée"}</Text>
            <Text style={styles.cardMetaSmall}>
              {fmtDate(d.date)} · {d.filename}
            </Text>
            {d.note && <Text style={styles.noteText}>{d.note}</Text>}
            <Badge variant="warning" label="Document importé" />
          </View>
        ))}

        {ordonnances.length === 0 && importedOrdonnances.length === 0 && (
          <Text style={styles.emptyText}>Aucune ordonnance enregistrée.</Text>
        )}
      </View>

      <MedicamentsAutoDeclares patientId={patientId} />
    </Screen>
  );
}

const emptyMedForm = { nom: "", dosage: "", motif: "", dateDebut: "", dateFin: "" };

function MedicamentsAutoDeclares({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyMedForm);

  const { data: medicaments = [] } = useQuery({
    queryKey: ["medicaments", patientId],
    queryFn: () => medicamentsApi.list(patientId),
    enabled: !!patientId,
  });

  const horsLigne = useHorsLigne();
  const createMutation = useMutation({
    mutationFn: (dto: CreateAutoDeclaredMedicamentPayload) =>
      envoyerOuGarder<AutoDeclaredMedicament>({ type: "medicament", pid: patientId, dto }, horsLigne),
    onSuccess: (created) => {
      if (estEnAttente(created)) annoncerMiseEnAttente();
      else {
        queryClient.setQueryData<AutoDeclaredMedicament[]>(["medicaments", patientId], (prev = []) => [
          created,
          ...prev,
        ]);
        Toast.show({ type: "success", text1: "Médicament déclaré" });
      }
      setForm(emptyMedForm);
      setShowForm(false);
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de la déclaration" }),
  });

  const canSubmit = !!form.nom.trim() && !!form.dosage.trim() && !!form.dateDebut.trim();

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Médicaments pris hors prescription</Text>
      <Text style={styles.cardMetaSmall}>
        Ces informations seront visibles par vos médecins. Elles ne remplacent pas une consultation
        médicale.
      </Text>

      <View style={styles.list}>
        {medicaments.map((m) => (
          <View key={m.id} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.flex1}>
                <Text style={styles.cardTitle}>
                  {m.nom} <Text style={styles.cardMetaSmall}>· {m.dosage}</Text>
                </Text>
                {m.motif && <Text style={styles.cardMetaSmall}>{m.motif}</Text>}
                <Text style={styles.cardMetaSmall}>
                  Du {m.dateDebut} {m.dateFin ? `au ${m.dateFin}` : "(en cours)"}
                </Text>
              </View>
              {m.validatedBy ? (
                <Badge variant="success" label={`Validé par ${m.validatedBy}`} />
              ) : (
                <Badge variant="outline" label="Auto-déclaré — non validé" />
              )}
            </View>
          </View>
        ))}
        {medicaments.length === 0 && (
          <Text style={styles.emptyText}>Aucun médicament auto-déclaré.</Text>
        )}
      </View>

      {showForm ? (
        <Animated.View style={styles.card} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
          <TextInput
            mode="outlined"
            label="Nom du médicament"
            value={form.nom}
            onChangeText={(v) => setForm((f) => ({ ...f, nom: v }))}
          />
          <TextInput
            mode="outlined"
            label="Dosage"
            value={form.dosage}
            onChangeText={(v) => setForm((f) => ({ ...f, dosage: v }))}
            placeholder="Ex: 500mg"
          />
          <TextInput
            mode="outlined"
            label="Motif (optionnel)"
            value={form.motif}
            onChangeText={(v) => setForm((f) => ({ ...f, motif: v }))}
          />
          <TextInput
            mode="outlined"
            label="Date de début"
            value={form.dateDebut}
            onChangeText={(v) => setForm((f) => ({ ...f, dateDebut: v }))}
            placeholder="AAAA-MM-JJ"
          />
          <TextInput
            mode="outlined"
            label="Date de fin (optionnel)"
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
              onPress={() =>
                createMutation.mutate({
                  nom: form.nom.trim(),
                  dosage: form.dosage.trim(),
                  motif: form.motif.trim() || undefined,
                  dateDebut: form.dateDebut.trim(),
                  dateFin: form.dateFin.trim() || undefined,
                })
              }
            >
              Déclarer
            </Button>
          </View>
        </Animated.View>
      ) : (
        <PressableScale style={styles.addRow} onPress={() => setShowForm(true)}>
          <Plus size={14} color={colors.primary} />
          <Text style={styles.addRowText}>Déclarer un médicament</Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -spacing.sm },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 20, fontWeight: "700" },
  list: { gap: spacing.md },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontWeight: "600", fontSize: 15 },
  cardMetaSmall: { fontSize: 12, color: colors.mutedForeground },
  dateText: { fontSize: 13, color: colors.mutedForeground },
  medList: { gap: spacing.xs, marginTop: spacing.xs },
  medRow: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  medNom: { fontSize: 14, fontWeight: "500" },
  medDetail: { fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
  importedCard: {
    borderWidth: 1,
    borderColor: "rgba(217,119,6,0.2)",
    backgroundColor: "rgba(217,119,6,0.05)",
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  noteText: { fontSize: 12, marginTop: 2 },
  emptyText: { fontSize: 13, color: colors.mutedForeground },
  flex1: { flex: 1 },
  section: { gap: spacing.sm, marginTop: spacing.lg },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  formActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  addRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  addRowText: { color: colors.primary, fontSize: 13, fontWeight: "600" },
});
