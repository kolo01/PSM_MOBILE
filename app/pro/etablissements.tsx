import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2 } from "lucide-react-native";
import { Alert, StyleSheet, View } from "react-native";
import { Button, RadioButton, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Chargement, toastErreur } from "@/components/pro/commun";
import { Badge } from "@/components/ui/badge";
import { Carte, EcranTitre, TitreSection, Vide } from "@/components/ui/kit";
import { Screen } from "@/components/ui/screen";
import { proEtablissementsApi, type AgendaGestion, type RattachementPro } from "@/lib/api/pro";
import { colors, spacing } from "@/theme";

export default function MesEtablissements() {
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["pro-etablissements"], queryFn: proEtablissementsApi.lister });
  const demandes = (data ?? []).filter((r) => r.statut === "en_attente");
  const actifs = (data ?? []).filter((r) => r.statut === "accepte");

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre
        icon={Building2}
        titre="Mes établissements"
        sousTitre="Les établissements où vous exercez. Leurs rendez-vous apparaissent dans « Mes RDV » avec le lieu."
      />
      {isLoading && <Chargement />}
      {data === null && <Vide>Cette rubrique sera disponible après la prochaine mise à jour du service.</Vide>}

      {demandes.length > 0 && <TitreSection>Demandes de rattachement</TitreSection>}
      {demandes.map((r) => (
        <Demande key={r.id} r={r} />
      ))}

      {data && <TitreSection>Établissements</TitreSection>}
      {data && actifs.length === 0 && (
        <Vide>Aucun établissement. Un établissement inscrit sur PSM peut vous envoyer une demande avec votre numéro d&apos;ordre.</Vide>
      )}
      {actifs.map((r) => (
        <Rattache key={r.id} r={r} />
      ))}
    </Screen>
  );
}

function Entete({ r }: { r: RattachementPro }) {
  return (
    <View style={s.entete}>
      <Building2 size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: "700" }}>{r.etablissement.nom}</Text>
        <Text style={s.petit}>{[r.etablissement.type, r.etablissement.adresse, r.etablissement.ville].filter(Boolean).join(" · ")}</Text>
      </View>
    </View>
  );
}

function ChoixAgenda({ valeur, onChange, desactive }: { valeur: AgendaGestion; onChange: (v: AgendaGestion) => void; desactive?: boolean }) {
  return (
    <RadioButton.Group value={valeur} onValueChange={(v) => onChange(v as AgendaGestion)}>
      <RadioButton.Item
        value="professionnel"
        label="Je gère mes créneaux dans cet établissement (depuis « Disponibilités »)"
        position="leading"
        disabled={desactive}
        labelStyle={s.radio}
        style={s.radioItem}
        color={colors.primary}
      />
      <RadioButton.Item
        value="etablissement"
        label="L'accueil de l'établissement gère mes créneaux"
        position="leading"
        disabled={desactive}
        labelStyle={s.radio}
        style={s.radioItem}
        color={colors.primary}
      />
    </RadioButton.Group>
  );
}

function Demande({ r }: { r: RattachementPro }) {
  const qc = useQueryClient();
  const [agenda, setAgenda] = useState<AgendaGestion>("etablissement");
  const m = useMutation({
    mutationFn: (accepte: boolean) => proEtablissementsApi.repondre(r.id, accepte, accepte ? agenda : undefined),
    onSuccess: (_d, accepte) => {
      Toast.show({ type: "success", text1: accepte ? "Rattachement accepté" : "Demande refusée" });
      qc.invalidateQueries({ queryKey: ["pro-etablissements"] });
    },
    onError: (e) => toastErreur(e),
  });
  return (
    <Carte>
      <Entete r={r} />
      <Text style={s.texte}>
        Cet établissement souhaite vous rattacher à son équipe. Ses agents verront vos rendez-vous dans l&apos;établissement, jamais vos
        dossiers patients.
      </Text>
      <ChoixAgenda valeur={agenda} onChange={setAgenda} desactive={m.isPending} />
      <View style={s.actions}>
        <Button mode="contained" onPress={() => m.mutate(true)} disabled={m.isPending}>
          Accepter
        </Button>
        <Button mode="outlined" onPress={() => m.mutate(false)} disabled={m.isPending}>
          Refuser
        </Button>
      </View>
    </Carte>
  );
}

function Rattache({ r }: { r: RattachementPro }) {
  const qc = useQueryClient();
  const agenda = useMutation({
    mutationFn: (v: AgendaGestion) => proEtablissementsApi.agenda(r.id, v),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Gestion de l'agenda modifiée" });
      qc.invalidateQueries({ queryKey: ["pro-etablissements"] });
    },
    onError: (e) => toastErreur(e),
  });
  const quitter = useMutation({
    mutationFn: () => proEtablissementsApi.quitter(r.id),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Vous avez quitté l'établissement" });
      qc.invalidateQueries({ queryKey: ["pro-etablissements"] });
    },
    onError: (e) => toastErreur(e),
  });
  return (
    <Carte>
      <Entete r={r} />
      <Badge label="Rattaché" variant="secondary" />
      <ChoixAgenda valeur={r.agendaGerePar} onChange={(v) => agenda.mutate(v)} desactive={agenda.isPending} />
      <Button
        compact
        textColor={colors.destructive}
        style={{ alignSelf: "flex-start" }}
        disabled={quitter.isPending}
        onPress={() =>
          Alert.alert(`Quitter ${r.etablissement.nom} ?`, "Vos rendez-vous passés restent dans l'historique.", [
            { text: "Annuler", style: "cancel" },
            { text: "Quitter", style: "destructive", onPress: () => quitter.mutate() },
          ])
        }
      >
        Quitter l&apos;établissement
      </Button>
    </Carte>
  );
}

const s = StyleSheet.create({
  entete: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  petit: { fontSize: 12, color: colors.mutedForeground },
  texte: { fontSize: 13 },
  radio: { fontSize: 13, textAlign: "left" },
  radioItem: { paddingVertical: 2, paddingHorizontal: 0 },
  actions: { flexDirection: "row", gap: spacing.sm },
});
