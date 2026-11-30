import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QrCode as QrIcon } from "lucide-react-native";
import { Share, View } from "react-native";
import { Button, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { QrCode } from "@/components/ui/qr-code";
import { Screen } from "@/components/ui/screen";
import { Select } from "@/components/ui/select";
import { Carte, EcranTitre, Ligne, TitreSection, Vide, fmtDateHeure } from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import { DUREES_PARTAGE, SECTIONS_PARTAGE, accesUrgenceApi, partagesApi, urlPartage, type ShareLink } from "@/lib/api/carnet";
import { usePatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";

const actif = (l: ShareLink) => !l.revokedAt && new Date(l.expiresAt) > new Date();

/** Partage du carnet par QR code (sections choisies, durée limitée, révocable) et accès d'urgence reçus. */
export default function PartageScreen() {
  const qc = useQueryClient();
  const { data: patient } = usePatient();
  const pid = patient?.id ?? "";
  const { data: liens = [], refetch, isRefetching } = useQuery({ queryKey: ["partages", pid], queryFn: () => partagesApi.list(pid), enabled: !!pid });
  const { data: urgences = [] } = useQuery({ queryKey: ["acces-urgence", pid], queryFn: () => accesUrgenceApi.list(pid), enabled: !!pid });
  const [sections, setSections] = useState<string[]>(["Consultations", "Ordonnances", "Antécédents"]);
  const [duree, setDuree] = useState<string>(DUREES_PARTAGE[1].label);
  const [affiche, setAffiche] = useState<ShareLink | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["partages", pid] });
  const creer = useMutation({
    mutationFn: () => partagesApi.create(pid, sections, DUREES_PARTAGE.find((d) => d.label === duree)!.heures),
    onSuccess: (l) => {
      setAffiche(l);
      refresh();
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec de la création" }),
  });
  const revoquer = useMutation({
    mutationFn: (id: string) => partagesApi.revoke(pid, id),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Lien révoqué" });
      setAffiche(null);
      refresh();
    },
  });
  if (!patient) return null;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre
        icon={QrIcon}
        titre="Partager mon carnet"
        sousTitre="Le destinataire scanne le QR code et voit uniquement les sections choisies, sans compte. Chaque ouverture vous est notifiée."
      />
      {affiche ? (
        <Carte>
          <View style={{ alignItems: "center", gap: spacing.sm }}>
            <QrCode value={urlPartage(affiche.token)} size={230} />
            <Text>Valable jusqu&apos;au {fmtDateHeure(affiche.expiresAt)}</Text>
          </View>
          <Button mode="outlined" onPress={() => Share.share({ message: urlPartage(affiche.token) })}>
            Envoyer le lien
          </Button>
          <Button onPress={() => setAffiche(null)}>Terminé</Button>
        </Carte>
      ) : (
        <Carte>
          <TitreSection>Nouveau QR code</TitreSection>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {SECTIONS_PARTAGE.map((s) => (
              <PressableScale key={s} onPress={() => setSections(sections.includes(s) ? sections.filter((x) => x !== s) : [...sections, s])}>
                <Badge label={s} variant={sections.includes(s) ? "default" : "outline"} />
              </PressableScale>
            ))}
          </View>
          <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Identité, groupe sanguin, allergies et contacts d&apos;urgence sont toujours inclus.</Text>
          <Select label="Durée" value={duree} options={DUREES_PARTAGE.map((d) => d.label)} onChange={setDuree} />
          <Button mode="contained" disabled={!sections.length} loading={creer.isPending} onPress={() => creer.mutate()}>
            Générer le QR code
          </Button>
        </Carte>
      )}

      <TitreSection>Mes liens</TitreSection>
      {liens.length === 0 && <Vide>Aucun lien de partage.</Vide>}
      {liens.map((l) => (
        <Carte key={l.id}>
          <Ligne
            titre={l.sections.join(", ")}
            detail={`${actif(l) ? `Expire le ${fmtDateHeure(l.expiresAt)}` : l.revokedAt ? "Révoqué" : "Expiré"} · ouvert ${l.nbAcces} fois`}
          />
          {actif(l) && (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Button compact mode="outlined" onPress={() => setAffiche(l)}>
                Afficher le QR
              </Button>
              <Button compact textColor={colors.destructive} onPress={() => revoquer.mutate(l.id)}>
                Révoquer
              </Button>
            </View>
          )}
        </Carte>
      ))}

      {urgences.length > 0 && (
        <>
          <TitreSection>Accès d&apos;urgence à mon dossier</TitreSection>
          {urgences.map((u) => (
            <Carte key={u.id} alerte>
              <Ligne titre={`${u.proNom} — ${fmtDateHeure(u.createdAt)}`} detail={`Motif : ${u.motif}`} />
            </Carte>
          ))}
        </>
      )}
    </Screen>
  );
}
