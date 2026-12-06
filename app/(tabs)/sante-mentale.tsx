import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Brain, Building2, ChevronLeft, Stethoscope } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Text } from "react-native-paper";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { usePatient } from "@/hooks/use-patient";
import { NiveauRisqueSanteMentale, santeMentaleApi } from "@/lib/api/dossier";
import { colors, radius, spacing } from "@/theme";

import { fmtDate } from "@/lib/format";
const RISQUE_VARIANT: Record<NiveauRisqueSanteMentale, "success" | "warning" | "destructive"> = {
  Faible: "success",
  Modéré: "warning",
  Élevé: "destructive",
};

export default function SanteMentaleScreen() {
  const router = useRouter();
  const { data: currentPatient } = usePatient();
  const patientId = currentPatient?.id ?? "";

  const {
    data: evaluations = [],
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["sante-mentale", patientId],
    queryFn: () => santeMentaleApi.list(patientId),
    enabled: !!patientId,
  });

  if (!currentPatient) return null;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <PressableScale style={styles.backRow} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>

      <View style={styles.titleRow}>
        <Brain size={22} color={colors.primary} />
        <Text style={styles.title}>Santé mentale</Text>
      </View>
      <Text style={styles.subtitle}>
        Évaluations enregistrées par vos professionnels de santé — lecture seule.
      </Text>

      <View style={styles.list}>
        {evaluations.map((ev) => (
          <View key={ev.id} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.flex1}>
                <Text style={styles.cardTitle}>
                  {ev.type}
                  {ev.score !== undefined && ev.score !== null
                    ? ` · ${ev.score}${ev.scoreMax ? `/${ev.scoreMax}` : ""}`
                    : ""}
                </Text>
                <Text style={styles.cardMetaSmall}>
                  {fmtDate(ev.date)}
                  {ev.typeEntretien ? ` · ${ev.typeEntretien}` : ""}
                </Text>
              </View>
              {ev.niveauRisque && (
                <Badge variant={RISQUE_VARIANT[ev.niveauRisque]} label={`Risque ${ev.niveauRisque.toLowerCase()}`} />
              )}
            </View>
            {ev.source === "interne" && ev.professionnel && (
              <View style={styles.metaRow}>
                <Stethoscope size={13} color={colors.mutedForeground} />
                <Text style={styles.cardMetaSmall}>{ev.professionnel}</Text>
              </View>
            )}
            {ev.source === "externe" && ev.programmeNom && (
              <View style={styles.metaRow}>
                <Building2 size={13} color={colors.mutedForeground} />
                <Text style={styles.cardMetaSmall}>Transmis par {ev.programmeNom}</Text>
              </View>
            )}
            {ev.notes && <Text style={styles.notes}>{ev.notes}</Text>}
          </View>
        ))}
        {evaluations.length === 0 && (
          <Text style={styles.emptyText}>
            Aucune évaluation enregistrée pour l&apos;instant. Vos évaluations (PHQ-9, GAD-7,
            MADRS...) apparaîtront ici après une consultation avec un professionnel.
          </Text>
        )}
      </View>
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
  cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  flex1: { flex: 1 },
  cardTitle: { fontWeight: "600", fontSize: 15 },
  cardMetaSmall: { fontSize: 12, color: colors.mutedForeground },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  notes: { fontSize: 13, marginTop: spacing.xs },
  emptyText: { fontSize: 13, color: colors.mutedForeground },
});
