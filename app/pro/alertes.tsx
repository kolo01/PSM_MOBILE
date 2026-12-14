import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { AlertCircle } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Chargement, Puces, toastErreur } from "@/components/pro/commun";
import { Badge } from "@/components/ui/badge";
import { Carte, EcranTitre, Vide, fmtDateHeure } from "@/components/ui/kit";
import { Screen } from "@/components/ui/screen";
import { alertesApi, type ProAlerte } from "@/lib/api/pro";
import { colors, spacing } from "@/theme";

const NIVEAU: Record<ProAlerte["niveau"], { label: string; variant: "destructive" | "warning" | "secondary" }> = {
  critique: { label: "Critique", variant: "destructive" },
  hors_seuil: { label: "Hors seuil", variant: "warning" },
  non_suivi: { label: "Non suivi", variant: "secondary" },
};

/** Alertes des protocoles de suivi (mesures hors seuil, critiques ou non saisies). */
export default function AlertesPro() {
  const qc = useQueryClient();
  const router = useRouter();
  const [onglet, setOnglet] = useState<"À traiter" | "Traitées">("À traiter");
  const traitee = onglet === "Traitées";
  const { data = [], isLoading, refetch, isRefetching } = useQuery({ queryKey: ["pro-alertes", traitee], queryFn: () => alertesApi.list(traitee) });
  const traiter = useMutation({
    mutationFn: alertesApi.traiter,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pro-alertes"] });
      Toast.show({ type: "success", text1: "Alerte marquée comme traitée" });
    },
    onError: (e) => toastErreur(e),
  });

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={AlertCircle} titre="Alertes protocoles" sousTitre="Mesures de vos patients suivis qui sortent des seuils fixés." />
      <Puces options={["À traiter", "Traitées"] as const} valeur={onglet} onChange={setOnglet} />
      {isLoading && <Chargement />}
      {!isLoading && data.length === 0 && <Vide>{traitee ? "Aucune alerte traitée." : "Aucune alerte à traiter."}</Vide>}
      {data.map((a) => (
        <Carte key={a.id} alerte={a.niveau === "critique" && !a.traitee}>
          <View style={s.ligne}>
            <Text style={{ fontWeight: "700", flex: 1 }}>{a.patientNom}</Text>
            <Badge label={NIVEAU[a.niveau]?.label ?? a.niveau} variant={NIVEAU[a.niveau]?.variant ?? "secondary"} />
          </View>
          <Text>
            {a.parametre} : {a.valeur}
          </Text>
          <Text style={s.petit}>
            Seuil : {a.seuil} · {fmtDateHeure(a.date)}
          </Text>
          {a.detail ? <Text style={s.petit}>{a.detail}</Text> : null}
          <View style={s.ligne}>
            <Button compact mode="outlined" onPress={() => router.push({ pathname: "/pro/patient/[id]", params: { id: a.patientId } })}>
              Dossier
            </Button>
            {!a.traitee && (
              <Button compact onPress={() => traiter.mutate(a.id)} disabled={traiter.isPending}>
                Marquer traitée
              </Button>
            )}
          </View>
        </Carte>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  petit: { fontSize: 12, color: colors.mutedForeground },
});
