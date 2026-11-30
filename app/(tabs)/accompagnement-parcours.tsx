import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Carte, Ligne, Vide, fmtDate } from "@/components/ui/kit";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { Etoiles, FormulaireEvaluation } from "@/components/vbg/evaluation";
import { ApiError } from "@/lib/api-client";
import { ETAT_LIBELLE, accompagnementApi, useSectionOuverte, type Evaluation, type PrestationVbg } from "@/lib/api/vbg";
import { colors, spacing } from "@/theme";

const VARIANTE = { evalue: "success", a_evaluer: "warning", prevu: "outline" } as const;

/** Mon parcours : statut de chaque étape (Évalué, À évaluer, Prévu) et évaluation d'un service (1 à 5 étoiles). */
export default function ParcoursScreen() {
  const qc = useQueryClient();
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: parcours = [], refetch, isRefetching } = useQuery({ queryKey: ["accompagnement-parcours", pid], queryFn: () => accompagnementApi.parcours(pid), enabled: ouverte });
  const [cible, setCible] = useState<PrestationVbg | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation>({ note: 0 });
  const evaluer = useMutation({
    mutationFn: () => accompagnementApi.evaluer(pid, cible!.id, evaluation),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Merci pour votre avis" });
      setCible(null);
      qc.invalidateQueries({ queryKey: ["accompagnement-parcours", pid] });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Avis non enregistré" }),
  });

  return (
    <SectionProtegee titre="Mon parcours" refreshing={isRefetching} onRefresh={refetch}>
      {parcours.length === 0 && <Vide>Aucune étape pour le moment.</Vide>}
      {parcours.map((p) => (
        <Carte key={p.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontWeight: "600", flex: 1 }}>{p.typeLibelle}</Text>
            <Badge variant={VARIANTE[p.etat]} label={ETAT_LIBELLE[p.etat]} />
          </View>
          <Ligne titre={p.etablissementNom} detail={`${fmtDate(p.date)}${p.source === "survivante" ? " · déclaré par vous" : ""}`} />
          {p.orientation && (
            <Text style={{ fontSize: 13 }}>
              → Suite : {p.orientation.versEtablissementNom}
              {p.orientation.datePrevue ? ` le ${fmtDate(p.orientation.datePrevue)}` : ""}
            </Text>
          )}
          {p.evaluation && <Etoiles value={p.evaluation.note} taille={16} />}
          {p.etat === "a_evaluer" && (
            <Button
              mode="contained"
              buttonColor={colors.primary}
              onPress={() => {
                setEvaluation({ note: 0 });
                setCible(p);
              }}
            >
              Évaluer ce service
            </Button>
          )}
        </Carte>
      ))}

      <Modal visible={!!cible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCible(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
            <Text style={{ fontSize: 18, fontWeight: "700" }}>Évaluer : {cible?.typeLibelle}</Text>
            <FormulaireEvaluation value={evaluation} onChange={setEvaluation} />
            <Button mode="contained" buttonColor={colors.primary} disabled={evaluation.note < 1 || evaluer.isPending} loading={evaluer.isPending} onPress={() => evaluer.mutate()}>
              Envoyer mon avis
            </Button>
            <Button onPress={() => setCible(null)}>Annuler</Button>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SectionProtegee>
  );
}
