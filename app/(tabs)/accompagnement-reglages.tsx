import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, Switch, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { Carte, Champ, TitreSection } from "@/components/ui/kit";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { ApiError } from "@/lib/api-client";
import { accompagnementApi, memoriserCamouflage, oublierJeton, type Camouflage, type EtatAccompagnement } from "@/lib/api/vbg";
import { colors, radius, spacing } from "@/theme";

const CAMOUFLAGES: { value: Camouflage; label: string; detail: string; dispo: boolean }[] = [
  { value: "aucun", label: "Aucun", detail: "L'appli s'ouvre normalement.", dispo: true },
  { value: "calculatrice", label: "Calculatrice", detail: "L'appli s'ouvre sur une calculatrice : votre code puis « = ».", dispo: true },
  { value: "meteo", label: "Météo", detail: "L'appli s'ouvre sur une météo : votre code dans « Rechercher une ville ».", dispo: true },
  { value: "notes", label: "Notes", detail: "L'appli s'ouvre sur un bloc-notes : votre code dans la recherche.", dispo: true },
];

/** Réglages discrétion : camouflage à l'ouverture, notifications neutres, contenu masqué, nom visible, code. */
export default function ReglagesScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { pid, etat } = useAccompagnement();
  const [codes, setCodes] = useState({ ancien: "", nouveau: "" });
  const maj = useMutation({
    mutationFn: (d: Partial<EtatAccompagnement>) => accompagnementApi.reglages(pid, d),
    onSuccess: async (e) => {
      qc.setQueryData(["accompagnement", pid], e);
      await memoriserCamouflage(e.camouflage);
      Toast.show({ type: "success", text1: "Réglage enregistré" });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Réglage non enregistré" }),
  });
  const changerCode = useMutation({
    mutationFn: () => accompagnementApi.changerCode(pid, codes.ancien, codes.nouveau),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Code modifié" });
      setCodes({ ancien: "", nouveau: "" });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Code non modifié" }),
  });
  const desactiver = useMutation({
    mutationFn: () => accompagnementApi.desactiver(pid),
    onSuccess: async () => {
      oublierJeton();
      await memoriserCamouflage("aucun");
      qc.invalidateQueries({ queryKey: ["accompagnement", pid] });
      router.replace("/(tabs)/dashboard");
    },
  });
  const e = etat.data;

  return (
    <SectionProtegee titre="Réglages discrétion">
      {e && (
        <>
          <Carte>
            <TitreSection>Écran de camouflage</TitreSection>
            <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
              L&apos;icône de l&apos;appli sur votre téléphone prend aussi cette apparence (et son nom, sur Android) une fois l&apos;appli quittée.
            </Text>
            {CAMOUFLAGES.map((c) => (
              <Pressable
                key={c.value}
                disabled={!c.dispo || maj.isPending}
                onPress={() => maj.mutate({ camouflage: c.value })}
                style={{
                  borderWidth: 1,
                  borderColor: e.camouflage === c.value ? colors.primary : colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  opacity: c.dispo ? 1 : 0.5,
                }}
              >
                <Text style={{ fontWeight: "600" }}>{c.label}</Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground }}>{c.detail}</Text>
              </Pressable>
            ))}
          </Carte>
          <Carte>
            <TitreSection>Notifications et visibilité</TitreSection>
            {(
              [
                ["notificationsNeutres", "Notifications neutres"],
                ["contenuMasque", "Contenu masqué (applications récentes, captures d'écran)"],
                ["nomVisible", "Montrer mon nom aux structures qui me suivent"],
              ] as const
            ).map(([cle, titre]) => (
              <View key={cle} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md }}>
                <Text style={{ flex: 1 }}>{titre}</Text>
                <Switch value={e[cle]} onValueChange={(v) => maj.mutate({ [cle]: v })} trackColor={{ true: colors.primary }} />
              </View>
            ))}
          </Carte>
          <Carte>
            <TitreSection>Mon code</TitreSection>
            <Champ label="Code actuel" value={codes.ancien} onChangeText={(v) => setCodes({ ...codes, ancien: v.replace(/\D/g, "") })} keyboardType="numeric" secureTextEntry maxLength={6} />
            <Champ label="Nouveau code" value={codes.nouveau} onChangeText={(v) => setCodes({ ...codes, nouveau: v.replace(/\D/g, "") })} keyboardType="numeric" secureTextEntry maxLength={6} />
            <Button mode="outlined" disabled={codes.ancien.length < 4 || codes.nouveau.length < 4 || changerCode.isPending} onPress={() => changerCode.mutate()}>
              Changer le code
            </Button>
          </Carte>
          <Carte alerte>
            <TitreSection>Fermer cet espace</TitreSection>
            <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Le menu disparaît ; vos éléments scellés sont conservés.</Text>
            <Button textColor={colors.destructive} disabled={desactiver.isPending} onPress={() => desactiver.mutate()}>
              Désactiver « Mon accompagnement »
            </Button>
          </Carte>
        </>
      )}
    </SectionProtegee>
  );
}
