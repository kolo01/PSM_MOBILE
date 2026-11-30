import { useRouter } from "expo-router";
import { View } from "react-native";
import { Text } from "react-native-paper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Apple, Baby, Brain, CalendarHeart, ChevronRight, Flower2, ScanSearch, Syringe, type LucideIcon } from "lucide-react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { Carte, EcranTitre, TitreSection } from "@/components/ui/kit";
import { prochesApi } from "@/lib/api/carnet";
import { setActivePatientId } from "@/lib/active-patient";
import { useSelfPatient } from "@/hooks/use-patient";
import { colors, radius, spacing } from "@/theme";

const ageDe = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / (365.25 * 86_400_000));

/** Repères généraux selon l'âge, à confirmer avec la sage-femme ou le médecin (l'appli ignore les examens faits hors PSM). */
function depistages(age: number): { titre: string; detail: string }[] {
  const l: { titre: string; detail: string }[] = [];
  if (age >= 25 && age <= 65) l.push({ titre: "Dépistage du cancer du col de l'utérus", detail: "À programmer avec votre sage-femme ou votre médecin." });
  if (age >= 25) l.push({ titre: "Examen des seins", detail: "Palpation par un professionnel, chaque année." });
  if (age >= 40) l.push({ titre: "Mammographie", detail: "À discuter avec votre médecin." });
  l.push({ titre: "Dépistage VIH et hépatite B", detail: "Gratuit et confidentiel ; à chaque grossesse." });
  return l;
}

const CARTES: { route: string; icon: LucideIcon; titre: string; detail: string }[] = [
  { route: "/(tabs)/grossesse", icon: Baby, titre: "Grossesse", detail: "Suivi, consultations prénatales" },
  { route: "/(tabs)/rdv", icon: CalendarHeart, titre: "Planification familiale", detail: "Prendre rendez-vous pour en parler" },
  { route: "/(tabs)/sante-femme", icon: ScanSearch, titre: "Dépistages", detail: "Ce qui est recommandé pour vous" },
  { route: "/(tabs)/vaccinations", icon: Syringe, titre: "Vaccinations", detail: "Tétanos, HPV, vaccins à jour" },
  { route: "/(tabs)/sante-mentale", icon: Brain, titre: "Santé mentale", detail: "Bien-être et écoute" },
  { route: "/(tabs)/nutrition", icon: Apple, titre: "Nutrition", detail: "Alimentation et suivi" },
];

/** Santé de la femme : dépistage à faire en tête, 6 cartes, carnet famille (un enfant → son profil). */
export default function SanteFemmeScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: self } = useSelfPatient();
  const { data: proches = [] } = useQuery({ queryKey: ["proches", self?.id], queryFn: () => prochesApi.list(self!.id), enabled: !!self?.id });
  if (!self) return null;

  return (
    <Screen>
      <EcranTitre icon={Flower2} titre="Santé de la femme" sousTitre="Vos dépistages, votre suivi et le carnet de votre famille." />
      <Carte alerte>
        <TitreSection>Dépistage à faire</TitreSection>
        {depistages(ageDe(self.dateNaissance)).map((d) => (
          <View key={d.titre}>
            <Text style={{ fontWeight: "600" }}>{d.titre}</Text>
            <Text style={{ fontSize: 12, color: colors.mutedForeground }}>{d.detail}</Text>
          </View>
        ))}
        <Text style={{ fontSize: 11, color: colors.mutedForeground }}>Repères généraux, à confirmer avec votre sage-femme ou votre médecin.</Text>
      </Carte>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {CARTES.map((c) => (
          <PressableScale
            key={c.titre}
            onPress={() => router.push(c.route as never)}
            style={{ width: "48%", borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, gap: 4 }}
          >
            <c.icon size={20} color={colors.primary} />
            <Text style={{ fontWeight: "600" }}>{c.titre}</Text>
            <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{c.detail}</Text>
          </PressableScale>
        ))}
      </View>
      <Carte>
        <TitreSection>Carnet famille</TitreSection>
        {proches.length === 0 && <Text style={{ color: colors.mutedForeground }}>Aucun enfant rattaché.</Text>}
        {proches.map((p) => (
          <PressableScale
            key={p.id}
            onPress={() => {
              setActivePatientId(p.id);
              qc.invalidateQueries({ queryKey: ["patients"] });
              router.push("/(tabs)/croissance" as never);
            }}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.sm }}
          >
            <View>
              <Text style={{ fontWeight: "600" }}>
                {p.prenom} {p.nom}
              </Text>
              <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                {p.lienTuteur ?? "Proche"} · {ageDe(p.dateNaissance)} ans · vaccins, croissance, consultations
              </Text>
            </View>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </PressableScale>
        ))}
        <Text style={{ fontSize: 11, color: colors.mutedForeground }}>Le profil d&apos;un enfant n&apos;a jamais accès à votre espace « Mon accompagnement ».</Text>
      </Carte>
    </Screen>
  );
}
