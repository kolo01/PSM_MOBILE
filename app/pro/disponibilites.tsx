import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Trash2 } from "lucide-react-native";
import { Alert, StyleSheet, View } from "react-native";
import { Button, IconButton, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Chargement, Puces, toastErreur } from "@/components/pro/commun";
import { Badge } from "@/components/ui/badge";
import { Carte, Champ, EcranTitre, TitreSection, Vide } from "@/components/ui/kit";
import { Screen } from "@/components/ui/screen";
import {
  creneauxApi,
  heureDe,
  heureValide,
  jourIso,
  libelleJour,
  prochainsJours,
  proEtablissementsApi,
  TYPES_RDV,
  type Creneau,
  type ProRdvType,
} from "@/lib/api/pro";
import { colors, spacing } from "@/theme";

const STATUT: Record<Creneau["statut"], { label: string; variant: "success" | "default" | "secondary" }> = {
  disponible: { label: "Disponible", variant: "success" },
  reserve: { label: "Réservé", variant: "default" },
  annule: { label: "Annulé", variant: "secondary" },
};

/** Établissements où le professionnel gère lui-même son agenda : lieux possibles de ses créneaux. */
function useLieux() {
  const { data } = useQuery({ queryKey: ["pro-etablissements"], queryFn: proEtablissementsApi.lister });
  return (data ?? []).filter((r) => r.statut === "accepte");
}

export default function Disponibilites() {
  const qc = useQueryClient();
  const lieux = useLieux();
  const [generation, setGeneration] = useState(false);
  const { data = [], isLoading, refetch, isRefetching } = useQuery({ queryKey: ["pro-creneaux"], queryFn: creneauxApi.list });
  const supprimer = useMutation({
    mutationFn: creneauxApi.supprimer,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pro-creneaux"] });
      Toast.show({ type: "success", text1: "Créneau supprimé" });
    },
    onError: (e) => toastErreur(e, "Impossible de supprimer ce créneau"),
  });

  if (generation) return <Generer onFin={() => setGeneration(false)} />;

  const aujourdhui = jourIso(new Date());
  const parJour = [...data]
    .filter((c) => c.date.slice(0, 10) >= aujourdhui)
    .sort((a, b) => a.date.localeCompare(b.date))
    .reduce<Record<string, Creneau[]>>((acc, c) => {
      (acc[c.date.slice(0, 10)] ??= []).push(c);
      return acc;
    }, {});
  const nomLieu = (c: Creneau) =>
    c.etablissementId ? (lieux.find((l) => l.etablissement.id === c.etablissementId)?.etablissement.nom ?? "Établissement") : "Exercice libéral";

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre
        icon={CalendarClock}
        titre="Mes disponibilités"
        sousTitre="Les créneaux publiés ici sont visibles des patients. Un créneau réservé apparaît dans « Mes RDV »."
      />
      <Button mode="contained" onPress={() => setGeneration(true)}>
        Publier des créneaux
      </Button>
      {isLoading && <Chargement texte="Chargement des créneaux…" />}
      {!isLoading && Object.keys(parJour).length === 0 && <Vide>Aucun créneau à venir.</Vide>}
      {Object.entries(parJour).map(([jour, items]) => (
        <Carte key={jour}>
          <Text style={s.jour}>{majuscule(new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</Text>
          {items.map((c) => (
            <View key={c.id} style={s.creneau}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700" }}>
                  {heureDe(c.date)} · {c.dureeMin} min
                </Text>
                <Text style={s.petit}>
                  {c.type} · {nomLieu(c)}
                </Text>
              </View>
              <Badge label={STATUT[c.statut].label} variant={STATUT[c.statut].variant} />
              {c.statut === "disponible" && (
                <IconButton
                  icon={() => <Trash2 size={18} color={colors.destructive} />}
                  accessibilityLabel="Supprimer le créneau"
                  disabled={supprimer.isPending}
                  onPress={() =>
                    Alert.alert("Supprimer ce créneau ?", `${heureDe(c.date)} · ${nomLieu(c)}`, [
                      { text: "Non", style: "cancel" },
                      { text: "Supprimer", style: "destructive", onPress: () => supprimer.mutate(c.id) },
                    ])
                  }
                />
              )}
            </View>
          ))}
        </Carte>
      ))}
    </Screen>
  );
}

const JOURS = prochainsJours(30);
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const DUREES = [15, 20, 30, 45, 60] as const;

function Generer({ onFin }: { onFin: () => void }) {
  const qc = useQueryClient();
  const { data: rattachements } = useQuery({ queryKey: ["pro-etablissements"], queryFn: proEtablissementsApi.lister });
  // Créneaux possibles dans un établissement seulement si le professionnel y gère lui-même son agenda.
  const lieux = (rattachements ?? []).filter((r) => r.statut === "accepte" && r.agendaGerePar === "professionnel");
  const [jour, setJour] = useState(jourIso(JOURS[0]));
  const [debut, setDebut] = useState("08:00");
  const [fin, setFin] = useState("12:00");
  const [duree, setDuree] = useState<number>(30);
  const [type, setType] = useState<ProRdvType>("Présentiel");
  const [lieu, setLieu] = useState<string>("liberal");

  const generer = useMutation({
    mutationFn: () =>
      creneauxApi.generer({ date: jour, heureDebut: debut, heureFin: fin, dureeMin: duree, type, etablissementId: lieu === "liberal" ? null : lieu }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["pro-creneaux"] });
      Toast.show({ type: "success", text1: `${c.length} créneau${c.length > 1 ? "x" : ""} publié${c.length > 1 ? "s" : ""}` });
      onFin();
    },
    onError: (e) => toastErreur(e, "Échec de la publication"),
  });
  const heuresOk = heureValide(debut) && heureValide(fin) && debut < fin;

  return (
    <Screen>
      <Button mode="text" onPress={onFin} style={{ alignSelf: "flex-start" }}>
        ← Mes disponibilités
      </Button>
      <Text style={s.titre}>Publier des créneaux</Text>
      <Text style={s.petit}>La plage est découpée en créneaux de la durée choisie.</Text>

      <TitreSection>Jour</TitreSection>
      <Puces options={JOURS.map(jourIso)} valeur={jour} onChange={setJour} libelle={(j) => libelleJour(new Date(`${j}T12:00:00`))} />
      <View style={s.heures}>
        <View style={{ flex: 1 }}>
          <Champ label="Début (HH:MM)" value={debut} onChangeText={setDebut} keyboardType="numeric" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Champ label="Fin (HH:MM)" value={fin} onChangeText={setFin} keyboardType="numeric" maxLength={5} />
        </View>
      </View>
      {!heuresOk && <Text style={s.erreur}>Heures au format HH:MM, la fin après le début.</Text>}
      <Text style={s.label}>Durée d&apos;un créneau</Text>
      <Puces options={DUREES} valeur={duree as (typeof DUREES)[number]} onChange={setDuree} libelle={(d) => `${d} min`} />
      <Text style={s.label}>Type</Text>
      <Puces options={TYPES_RDV} valeur={type} onChange={setType} />
      <Text style={s.label}>Lieu</Text>
      <Puces
        options={["liberal", ...lieux.map((l) => l.etablissement.id)]}
        valeur={lieu}
        onChange={setLieu}
        libelle={(v) => (v === "liberal" ? "Exercice libéral" : (lieux.find((l) => l.etablissement.id === v)?.etablissement.nom ?? "Établissement"))}
      />
      <Button mode="contained" disabled={!heuresOk || generer.isPending} loading={generer.isPending} onPress={() => generer.mutate()}>
        Publier
      </Button>
    </Screen>
  );
}

const s = StyleSheet.create({
  jour: { fontWeight: "700" },
  creneau: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  petit: { fontSize: 12, color: colors.mutedForeground },
  titre: { fontSize: 20, fontWeight: "700" },
  label: { fontSize: 12, fontWeight: "600", color: colors.foreground },
  erreur: { fontSize: 12, color: colors.destructive },
  heures: { flexDirection: "row", gap: spacing.sm },
});
