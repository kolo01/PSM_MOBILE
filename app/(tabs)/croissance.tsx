import { useQuery } from "@tanstack/react-query";
import { LineChart as ChartIcon } from "lucide-react-native";
import { View } from "react-native";
import { Text } from "react-native-paper";
import { LineChart } from "react-native-gifted-charts";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { Carte, EcranTitre, TitreSection, Vide } from "@/components/ui/kit";
import { vaccinationsApi, vitalsApi } from "@/lib/api/dossier";
import { suivreCalendrier } from "@/lib/calendrier-vaccinal";
import { usePatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";

const COURBES = [
  { key: "poids", label: "Poids (kg)" },
  { key: "taille", label: "Taille (cm)" },
  { key: "perimetre_cranien", label: "Périmètre crânien (cm)" },
] as const;

/** Croissance de l'enfant (mesures selon l'âge en mois) et calendrier vaccinal PEV. */
export default function CroissanceScreen() {
  const { data: patient } = usePatient();
  const pid = patient?.id ?? "";
  const { data: mesures = [], refetch, isRefetching } = useQuery({ queryKey: ["vitals", pid], queryFn: () => vitalsApi.list(pid), enabled: !!pid });
  const { data: vaccins = [] } = useQuery({ queryKey: ["vaccinations", pid], queryFn: () => vaccinationsApi.list(pid), enabled: !!pid });
  if (!patient) return null;
  const naissance = new Date(patient.dateNaissance).getTime();
  const ageMois = (d: string) => Math.round((new Date(d).getTime() - naissance) / (30.4375 * 86_400_000));
  const doses = suivreCalendrier(patient.dateNaissance, vaccins);
  const retards = doses.filter((d) => d.statut === "en_retard").length;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={ChartIcon} titre={`Croissance de ${patient.prenom}`} sousTitre="Mesures saisies par les soignants ou par vous-même." />
      {COURBES.map((c) => {
        const points = mesures
          .filter((m) => m.key === c.key)
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((m) => ({ value: m.valeur, label: `${ageMois(m.date)}m` }));
        return (
          <Carte key={c.key}>
            <TitreSection>{c.label}</TitreSection>
            {points.length === 0 ? (
              <Vide>Aucune mesure.</Vide>
            ) : (
              <LineChart
                data={points}
                color={colors.primary}
                thickness={2.5}
                height={160}
                curved
                dataPointsColor={colors.primary}
                yAxisTextStyle={{ color: colors.mutedForeground, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: colors.mutedForeground, fontSize: 10 }}
              />
            )}
          </Carte>
        );
      })}
      <Carte>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <TitreSection>Calendrier vaccinal (PEV)</TitreSection>
          <Badge variant={retards ? "destructive" : "success"} label={retards ? `${retards} en retard` : "À jour"} />
        </View>
        {doses.map((d) => (
          <View key={`${d.antigene}-${d.dose}`} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, paddingVertical: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13 }}>
                {d.antigene} — dose {d.dose}
              </Text>
              <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                {d.age} · prévue le {d.prevueLe.toLocaleDateString("fr-FR")}
              </Text>
            </View>
            <Badge
              variant={d.statut === "faite" ? "success" : d.statut === "en_retard" ? "destructive" : "outline"}
              label={d.statut === "faite" ? "Faite" : d.statut === "en_retard" ? "En retard" : "À venir"}
            />
          </View>
        ))}
        <Text style={{ fontSize: 11, color: colors.mutedForeground }}>Aide au suivi d&apos;après le calendrier PEV ; seul votre soignant peut confirmer une dose.</Text>
      </Carte>
    </Screen>
  );
}
