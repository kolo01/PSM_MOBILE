import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Baby } from "lucide-react-native";
import { View } from "react-native";
import { Button, ProgressBar, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { Carte, Champ, EcranTitre, Ligne, Vide, fmtDate } from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import { ISSUES_GROSSESSE, MODES_ACCOUCHEMENT, grossessesApi } from "@/lib/api/carnet";
import { usePatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";

/** Suivi de grossesse : terme, consultations prénatales, issue. La patiente peut déclarer sa grossesse. */
export default function GrossesseScreen() {
  const qc = useQueryClient();
  const { data: patient } = usePatient();
  const pid = patient?.id ?? "";
  const { data: suivis = [], refetch, isRefetching } = useQuery({ queryKey: ["grossesses", pid], queryFn: () => grossessesApi.list(pid), enabled: !!pid });
  const [ddr, setDdr] = useState("");
  const declarer = useMutation({
    mutationFn: () => grossessesApi.create(pid, { ddr }),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Grossesse enregistrée" });
      setDdr("");
      qc.invalidateQueries({ queryKey: ["grossesses", pid] });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec de l'enregistrement" }),
  });
  if (!patient) return null;
  const enCours = suivis.some((s) => s.grossesse.statut === "en_cours");

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={Baby} titre="Suivi de grossesse" sousTitre="Terme et consultations prénatales renseignés par votre sage-femme ou votre médecin." />
      {patient.sexe !== "F" && <Vide>Le suivi de grossesse concerne les carnets de patientes.</Vide>}
      {patient.sexe === "F" && !enCours && (
        <Carte>
          <Text style={{ fontWeight: "700" }}>Déclarer une grossesse</Text>
          <Champ label="Date des dernières règles (AAAA-MM-JJ)" value={ddr} onChangeText={setDdr} />
          <Button mode="contained" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(ddr)} loading={declarer.isPending} onPress={() => declarer.mutate()}>
            Enregistrer
          </Button>
        </Carte>
      )}
      {patient.sexe === "F" && suivis.length === 0 && <Vide>Aucune grossesse enregistrée.</Vide>}
      {suivis.map(({ grossesse: g, consultations, termeActuelSa }) => (
        <Carte key={g.id}>
          <Ligne titre={`Grossesse — DDR ${fmtDate(g.ddr)}`} detail={`Terme prévu le ${fmtDate(g.dpa)}${g.suiviPar ? ` · suivie par ${g.suiviPar}` : ""}`} />
          {g.statut === "en_cours" && termeActuelSa !== null ? (
            <View style={{ gap: 4 }}>
              <Badge label={`${termeActuelSa} SA`} />
              <ProgressBar progress={Math.min(1, termeActuelSa / 41)} color={colors.primary} />
            </View>
          ) : (
            <Badge
              variant="outline"
              label={`${ISSUES_GROSSESSE[g.issue ?? ""] ?? "Terminée"} le ${fmtDate(g.dateIssue)}${g.modeAccouchement ? ` · ${MODES_ACCOUCHEMENT[g.modeAccouchement]}` : ""}${g.poidsNaissance ? ` · ${g.poidsNaissance} g` : ""}`}
            />
          )}
          <Text style={{ fontWeight: "600", marginTop: spacing.sm }}>Consultations prénatales</Text>
          {consultations.length === 0 && <Vide>Aucune pour l&apos;instant.</Vide>}
          {consultations.map((c) => (
            <Ligne
              key={c.id}
              titre={`${fmtDate(c.date)} — ${c.termeSa ?? "?"} SA`}
              detail={[c.poids && `${c.poids} kg`, c.tas && `TA ${c.tas}/${c.tad ?? "—"}`, c.hauteurUterine && `HU ${c.hauteurUterine} cm`, c.bcf && `BCF ${c.bcf}`, c.notes, c.professionnel]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
        </Carte>
      ))}
    </Screen>
  );
}
