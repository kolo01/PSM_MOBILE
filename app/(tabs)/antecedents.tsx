import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Trash2 } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { Select } from "@/components/ui/select";
import { Carte, Champ, EcranTitre, Ligne, TitreSection, Vide, fmtDate } from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import {
  ANTECEDENT_LABELS,
  GRAVITE_LABELS,
  cliniqueApi,
  type Allergie,
  type Antecedent,
  type AntecedentType,
  type Gravite,
  type Hospitalisation,
  type Pathologie,
  type RubriqueClinique,
} from "@/lib/api/carnet";
import { usePatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";
import { useHorsLigne } from "@/lib/reseau";
import { annoncerMiseEnAttente, envoyerOuGarder, estEnAttente } from "@/lib/saisies-hors-ligne";

const TITRES: Record<RubriqueClinique, string> = {
  allergies: "Allergies",
  pathologies: "Pathologies chroniques",
  antecedents: "Antécédents",
  hospitalisations: "Hospitalisations",
};
const inverse = <T extends string>(m: Record<T, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<string, T>;

/** Antécédents, allergies, pathologies, hospitalisations : déclarés par le patient, validés par un professionnel. */
export default function AntecedentsScreen() {
  const qc = useQueryClient();
  const { data: patient } = usePatient();
  const pid = patient?.id ?? "";
  const { data, refetch, isRefetching } = useQuery({ queryKey: ["clinique", pid], queryFn: () => cliniqueApi.all(pid), enabled: !!pid });
  const [rubrique, setRubrique] = useState<RubriqueClinique | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["clinique", pid] });
    qc.invalidateQueries({ queryKey: ["patients"] });
  };
  const horsLigne = useHorsLigne();
  const creer = useMutation({
    mutationFn: () =>
      envoyerOuGarder(
        { type: "clinique", pid, rubrique: rubrique!, dto: Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "")) },
        horsLigne,
      ),
    onSuccess: (r) => {
      if (estEnAttente(r)) annoncerMiseEnAttente();
      else Toast.show({ type: "success", text1: "Déclaration enregistrée", text2: "Elle sera validée par un professionnel." });
      setRubrique(null);
      setF({});
      refresh();
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec de l'enregistrement" }),
  });
  const supprimer = useMutation({
    mutationFn: ({ type, id }: { type: RubriqueClinique; id: string }) => cliniqueApi.remove(pid, type, id),
    onSuccess: refresh,
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Suppression impossible" }),
  });
  if (!patient) return null;

  const resume = (type: RubriqueClinique, it: Antecedent | Allergie | Pathologie | Hospitalisation) => {
    if (type === "allergies") {
      const a = it as Allergie;
      return { t: a.substance, d: [GRAVITE_LABELS[a.gravite], a.reaction].filter(Boolean).join(" · ") };
    }
    if (type === "pathologies") {
      const p = it as Pathologie;
      return { t: p.libelle, d: [p.codeCim, p.statut === "active" ? "Active" : "Résolue", p.dateDiagnostic && `depuis ${fmtDate(p.dateDiagnostic)}`].filter(Boolean).join(" · ") };
    }
    if (type === "antecedents") {
      const a = it as Antecedent;
      return { t: a.libelle, d: [ANTECEDENT_LABELS[a.type], a.date && fmtDate(a.date)].filter(Boolean).join(" · ") };
    }
    const h = it as Hospitalisation;
    return { t: `${h.motif} — ${h.etablissement}`, d: `du ${fmtDate(h.dateEntree)}${h.dateSortie ? ` au ${fmtDate(h.dateSortie)}` : ""}` };
  };

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={ClipboardList} titre="Antécédents & allergies" sousTitre="Vos déclarations sont validées par un professionnel de santé." />
      {(Object.keys(TITRES) as RubriqueClinique[]).map((type) => {
        const liste = (data?.[type] ?? []) as (Antecedent | Allergie | Pathologie | Hospitalisation)[];
        return (
          <Carte key={type}>
            <View style={styles.head}>
              <TitreSection>{TITRES[type]}</TitreSection>
              <Button compact mode="text" onPress={() => { setRubrique(type); setF({}); }}>
                + Déclarer
              </Button>
            </View>
            {liste.length === 0 && <Vide>Rien de renseigné.</Vide>}
            {liste.map((it) => {
              const r = resume(type, it);
              return (
                <View key={it.id} style={styles.item}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Ligne titre={r.t} detail={r.d} />
                    <Badge
                      variant={it.validatedBy ? "success" : "warning"}
                      label={it.validatedBy ? (it.source === "pro" ? `Saisi par ${it.auteur ?? it.validatedBy}` : `Validé par ${it.validatedBy}`) : "À valider"}
                    />
                  </View>
                  {it.source === "patient" && !it.validatedBy && (
                    <PressableScale onPress={() => supprimer.mutate({ type, id: it.id })}>
                      <Trash2 size={18} color={colors.destructive} />
                    </PressableScale>
                  )}
                </View>
              );
            })}
            {rubrique === type && (
              <View style={styles.form}>
                {type === "allergies" && (
                  <>
                    <Champ label="Substance *" value={f.substance ?? ""} onChangeText={(v) => setF({ ...f, substance: v })} />
                    <Select label="Gravité" value={GRAVITE_LABELS[(f.gravite as Gravite) ?? "moderee"]} options={Object.values(GRAVITE_LABELS)} onChange={(v) => setF({ ...f, gravite: inverse(GRAVITE_LABELS)[v] })} />
                    <Champ label="Réaction observée" value={f.reaction ?? ""} onChangeText={(v) => setF({ ...f, reaction: v })} />
                  </>
                )}
                {type === "pathologies" && (
                  <>
                    <Champ label="Pathologie *" value={f.libelle ?? ""} onChangeText={(v) => setF({ ...f, libelle: v })} />
                    <Champ label="Diagnostiquée le (AAAA-MM-JJ)" value={f.dateDiagnostic ?? ""} onChangeText={(v) => setF({ ...f, dateDiagnostic: v })} />
                  </>
                )}
                {type === "antecedents" && (
                  <>
                    <Select label="Type" value={ANTECEDENT_LABELS[(f.type as AntecedentType) ?? "medical"]} options={Object.values(ANTECEDENT_LABELS)} onChange={(v) => setF({ ...f, type: inverse(ANTECEDENT_LABELS)[v] })} />
                    <Champ label="Antécédent *" value={f.libelle ?? ""} onChangeText={(v) => setF({ ...f, libelle: v })} />
                    <Champ label="Date (AAAA-MM-JJ)" value={f.date ?? ""} onChangeText={(v) => setF({ ...f, date: v })} />
                  </>
                )}
                {type === "hospitalisations" && (
                  <>
                    <Champ label="Établissement *" value={f.etablissement ?? ""} onChangeText={(v) => setF({ ...f, etablissement: v })} />
                    <Champ label="Motif *" value={f.motif ?? ""} onChangeText={(v) => setF({ ...f, motif: v })} />
                    <Champ label="Entrée le (AAAA-MM-JJ) *" value={f.dateEntree ?? ""} onChangeText={(v) => setF({ ...f, dateEntree: v })} />
                    <Champ label="Sortie le (AAAA-MM-JJ)" value={f.dateSortie ?? ""} onChangeText={(v) => setF({ ...f, dateSortie: v })} />
                  </>
                )}
                <View style={styles.actions}>
                  <Button mode="text" onPress={() => setRubrique(null)}>
                    Annuler
                  </Button>
                  <Button mode="contained" loading={creer.isPending} onPress={() => creer.mutate()}>
                    Enregistrer
                  </Button>
                </View>
              </View>
            )}
          </Carte>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  item: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border },
  form: { gap: spacing.sm, paddingTop: spacing.sm },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm },
});
