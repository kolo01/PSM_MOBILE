import { useState } from "react";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartHandshake } from "lucide-react-native";
import { Alert, Share, View } from "react-native";
import { Button, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import {
  Carte,
  Champ,
  EcranTitre,
  Ligne,
  TitreSection,
  fmtDate,
  fmtDateHeure,
} from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import { searchPros, type ProSearchResult } from "@/lib/api/annuaire";
import { profilApi } from "@/lib/api/carnet";
import { consentementApi } from "@/lib/api/consentement";
import { fmtVersion } from "@/lib/legal";
import {
  consentsApi,
  consultationsApi,
  emergencyContactsApi,
  ordonnancesApi,
  vaccinationsApi,
  vitalsApi,
} from "@/lib/api/dossier";
import { usePatient } from "@/hooks/use-patient";
import { colors, radius, spacing } from "@/theme";

const erreur = (e: unknown, d: string) =>
  e instanceof ApiError ? e.message : d;

/** Médecin traitant, personne de confiance, directives anticipées, export et effacement des données. */
export default function SoinsScreen() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: p } = usePatient();
  const [q, setQ] = useState("");
  const [pc, setPc] = useState<{
    nom: string;
    lien: string;
    telephone: string;
  } | null>(null);
  const [directives, setDirectives] = useState<string | null>(null);
  const { data: resultats = [] } = useQuery({
    queryKey: ["annuaire-pros", q],
    queryFn: () => searchPros(q.length > 2 ? { nom: q } : {}),
    enabled: q.trim().length >= 2,
  });
  const { data: consentement } = useQuery({
    queryKey: ["consentement"],
    queryFn: consentementApi.etat,
  });
  const { data: effacement } = useQuery({
    queryKey: ["effacement", p?.id],
    queryFn: () => profilApi.erasureCurrent(p!.id),
    enabled: !!p?.id,
  });
  const maj = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      profilApi.update(p!.id, data),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Enregistré" });
      setQ("");
      qc.invalidateQueries({ queryKey: ["patients"] });
    },
    onError: (e) =>
      Toast.show({
        type: "error",
        text1: erreur(e, "Échec de l'enregistrement"),
      }),
  });
  const demanderEffacement = useMutation({
    mutationFn: () => profilApi.requestErasure(p!.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["effacement", p?.id] }),
    onError: (e) =>
      Toast.show({ type: "error", text1: erreur(e, "Échec de la demande") }),
  });
  const annulerEffacement = useMutation({
    mutationFn: () => profilApi.cancelErasure(effacement!.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["effacement", p?.id] }),
  });
  if (!p) return null;
  const pcVal = pc ?? {
    nom: p.personneConfiance?.nom ?? "",
    lien: p.personneConfiance?.lien ?? "",
    telephone: p.personneConfiance?.telephone ?? "",
  };
  const dirVal = directives ?? p.directivesAnticipees ?? "";

  const exporter = async () => {
    const sources = {
      consultations: consultationsApi.list(p.id),
      ordonnances: ordonnancesApi.list(p.id),
      vaccinations: vaccinationsApi.list(p.id),
      constantes: vitalsApi.list(p.id),
      contactsUrgence: emergencyContactsApi.list(p.id),
      consentements: consentsApi.list(p.id),
    };
    const entries = await Promise.all(
      Object.entries(sources).map(
        async ([k, pr]) =>
          [k, await pr.catch(() => ({ erreur: "indisponible" }))] as const,
      ),
    );
    await Share.share({
      message: JSON.stringify(
        {
          exporteLe: new Date().toISOString(),
          patient: p,
          ...Object.fromEntries(entries),
        },
        null,
        2,
      ),
    });
  };

  return (
    <Screen>
      <EcranTitre icon={HeartHandshake} titre="Mes soins & mes droits" />

      <Carte>
        <TitreSection>Médecin traitant</TitreSection>
        <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
          Il a accès à l&apos;ensemble de votre dossier tant que vous le
          désignez.
        </Text>
        {p.medecinTraitantNom ? (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text style={{ fontWeight: "600" }}>{p.medecinTraitantNom}</Text>
            <Button
              compact
              textColor={colors.destructive}
              onPress={() => maj.mutate({ medecinTraitantProId: "" })}
            >
              Retirer
            </Button>
          </View>
        ) : null}
        <Champ label="Rechercher un médecin" value={q} onChangeText={setQ} />
        {resultats
          .filter((r) =>
            `${r.nom} ${r.specialite}`.toLowerCase().includes(q.toLowerCase()),
          )
          .slice(0, 5)
          .map((r: ProSearchResult) => (
            <PressableScale
              key={r.id}
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
              }}
              onPress={() => maj.mutate({ medecinTraitantProId: r.id })}
            >
              <Ligne
                titre={r.nom}
                detail={`${r.specialite} · ${r.etablissement ?? r.ville} — toucher pour désigner`}
              />
            </PressableScale>
          ))}
      </Carte>

      <Carte>
        <TitreSection>Personne de confiance</TitreSection>
        <Champ
          label="Nom et prénom"
          value={pcVal.nom}
          onChangeText={(v) => setPc({ ...pcVal, nom: v })}
        />
        <Champ
          label="Lien"
          value={pcVal.lien}
          onChangeText={(v) => setPc({ ...pcVal, lien: v })}
        />
        <Champ
          label="Téléphone"
          keyboardType="phone-pad"
          value={pcVal.telephone}
          onChangeText={(v) => setPc({ ...pcVal, telephone: v })}
        />
        <Button
          mode="outlined"
          onPress={() =>
            maj.mutate({ personneConfiance: pcVal.nom.trim() ? pcVal : [] })
          }
        >
          Enregistrer
        </Button>
      </Carte>

      <Carte>
        <TitreSection>Directives anticipées</TitreSection>
        <Champ
          label="Vos souhaits de soins"
          value={dirVal}
          onChangeText={setDirectives}
          multiline
        />
        <Button
          mode="outlined"
          onPress={() => maj.mutate({ directivesAnticipees: dirVal })}
        >
          Enregistrer
        </Button>
      </Carte>

      <Carte alerte>
        <TitreSection>Mes droits sur mes données</TitreSection>
        <Button
          compact
          mode="text"
          onPress={() => router.push("/(tabs)/conditions" as never)}
        >
          Relire les conditions et la politique de confidentialité
        </Button>
        <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
          {consentement?.accepteLe
            ? `Conditions et politique de confidentialité (version du ${fmtVersion(consentement.versionAcceptee)}) acceptées le ${fmtDateHeure(consentement.accepteLe)}${consentement.par === "representant_legal" ? " par votre représentant légal" : ""}.`
            : "Aucun consentement enregistré."}
        </Text>
        <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
          Retirer votre consentement au traitement de vos données de santé
          revient à demander l&apos;effacement de votre carnet : le service ne
          peut pas fonctionner sans ces données. Les accès accordés aux
          professionnels se retirent dans « Mes accès ».
        </Text>
        <Button mode="outlined" onPress={exporter}>
          Exporter mes données
        </Button>
        {effacement ? (
          <>
            <Text>
              Effacement prévu le {fmtDate(effacement.executionPrevueLe)} :
              votre carnet et celui de vos proches seront supprimés.
            </Text>
            <Button onPress={() => annulerEffacement.mutate()}>
              Annuler ma demande
            </Button>
          </>
        ) : (
          <Button
            textColor={colors.destructive}
            onPress={() =>
              Alert.alert(
                "Demander l'effacement ?",
                "Après un délai de rétractation de 30 jours (annulable), seront supprimés votre identité, tout le contenu médical de votre carnet et de celui des proches que vous gérez, vos contacts et vos messages. Tous les accès et liens de partage seront révoqués.",
                [
                  { text: "Annuler", style: "cancel" },
                  {
                    text: "Confirmer",
                    style: "destructive",
                    onPress: () => demanderEffacement.mutate(),
                  },
                ],
              )
            }
          >
            Demander l&apos;effacement
          </Button>
        )}
      </Carte>
    </Screen>
  );
}
