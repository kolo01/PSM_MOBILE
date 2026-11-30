import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Text } from "react-native-paper";
import { Bot, CalendarClock, ChevronRight, FileLock2, Plane, Route, Settings2, ShieldCheck, Star, Users, type LucideIcon } from "lucide-react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Badge } from "@/components/ui/badge";
import { Carte, TitreSection, fmtDate } from "@/components/ui/kit";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { accompagnementApi, useSectionOuverte } from "@/lib/api/vbg";
import { colors, radius, spacing } from "@/theme";

function Tuile({ icon: Icon, titre, detail, route }: { icon: LucideIcon; titre: string; detail: string; route: string }) {
  const router = useRouter();
  return (
    <PressableScale
      onPress={() => router.push(route as never)}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md }}
    >
      <Icon size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: "600" }}>{titre}</Text>
        <Text style={{ fontSize: 12, color: colors.mutedForeground }}>{detail}</Text>
      </View>
      <ChevronRight size={18} color={colors.mutedForeground} />
    </PressableScale>
  );
}

/** Accueil de « Mon accompagnement » (section protégée, ouverte par le code personnel). */
export default function AccompagnementScreen() {
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: parcours = [], refetch, isRefetching } = useQuery({ queryKey: ["accompagnement-parcours", pid], queryFn: () => accompagnementApi.parcours(pid), enabled: ouverte });
  const { data: elements = [] } = useQuery({ queryKey: ["accompagnement-elements", pid], queryFn: () => accompagnementApi.elements(pid), enabled: ouverte });
  const aEvaluer = parcours.filter((p) => p.etat === "a_evaluer");
  const prochain = parcours.filter((p) => p.etat === "prevu").sort((a, b) => a.date.localeCompare(b.date))[0];

  return (
    <SectionProtegee titre="Mon accompagnement" sousTitre="Votre parcours, vos documents et vos accès." refreshing={isRefetching} onRefresh={refetch}>
      <Carte>
        <TitreSection>À faire</TitreSection>
        {aEvaluer[0] ? (
          <Text>
            <Star size={14} color={colors.primary} /> Évaluer : {aEvaluer[0].typeLibelle} ({aEvaluer[0].etablissementNom})
          </Text>
        ) : (
          <Text style={{ color: colors.mutedForeground }}>Rien à évaluer pour le moment.</Text>
        )}
        <Text>
          <CalendarClock size={14} color={colors.primary} />{" "}
          {prochain ? `Prochain rendez-vous : ${fmtDate(prochain.date)} · ${prochain.typeLibelle} · ${prochain.etablissementNom}` : "Aucun rendez-vous prévu."}
        </Text>
      </Carte>
      <Tuile icon={Route} titre="Mon parcours" detail={`${parcours.length} étape(s) · statuts Évalué, À évaluer, Prévu`} route="/(tabs)/accompagnement-parcours" />
      <Tuile icon={Star} titre="Déclarer une prestation" detail="Un service reçu, et votre avis" route="/(tabs)/accompagnement-declarer" />
      <Tuile icon={FileLock2} titre="Mes documents" detail={`${elements.length} élément(s) scellé(s), dont certificats`} route="/(tabs)/accompagnement-preuves" />
      <Tuile icon={ShieldCheck} titre="Gérer les accès et le partage" detail="Qui voit cet espace, partage par QR code" route="/(tabs)/acces" />
      <Tuile icon={Users} titre="Mes proches de confiance" detail="Vos proches ne voient jamais cet espace" route="/(tabs)/accompagnement-proches" />
      <Tuile icon={Bot} titre="Assistant" detail="Rendez-vous, droits, aide · 5 langues" route="/(tabs)/accompagnement-assistant" />
      <Tuile icon={Plane} titre="Voyager avec mon carnet" detail="Résumé lisible à l'étranger, sans compte" route="/(tabs)/accompagnement-voyager" />
      <Tuile icon={Settings2} titre="Réglages discrétion" detail="Calculatrice, notifications, code" route="/(tabs)/accompagnement-reglages" />
      {etat.data?.code && (
        <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
          Votre code de suivi auprès des structures : <Badge variant="outline" label={etat.data.code} />
        </Text>
      )}
    </SectionProtegee>
  );
}
