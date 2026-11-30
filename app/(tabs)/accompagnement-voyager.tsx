import { useState } from "react";
import { Linking, Share, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { QrCode } from "@/components/ui/qr-code";
import { Carte, Champ, Ligne, TitreSection, Vide, fmtDate } from "@/components/ui/kit";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { ApiError } from "@/lib/api-client";
import { partagesApi, urlPartage, type ShareLink } from "@/lib/api/carnet";
import { useSectionOuverte } from "@/lib/api/vbg";
import { colors, spacing } from "@/theme";

const SECTIONS = ["Antécédents", "Vaccinations", "Ordonnances", "Consultations", "Examens", "Constantes", "Mon accompagnement"];
const DUREES = [
  { heures: 168, label: "7 jours" },
  { heures: 720, label: "30 jours" },
];
const actif = (l: ShareLink) => !l.revokedAt && new Date(l.expiresAt) > new Date();

/** Voyager avec mon carnet : résumé lisible sans compte par la structure d'accueil (QR code), destination et sections choisies. */
export default function VoyagerScreen() {
  const qc = useQueryClient();
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: liens = [] } = useQuery({ queryKey: ["partages", pid], queryFn: () => partagesApi.list(pid), enabled: ouverte });
  const voyages = liens.filter((l) => l.usage === "voyage");
  const [destination, setDestination] = useState("");
  const [sections, setSections] = useState<string[]>(["Antécédents", "Vaccinations", "Ordonnances"]);
  const [duree, setDuree] = useState(720);
  const [affiche, setAffiche] = useState<ShareLink | null>(null);
  const creer = useMutation({
    mutationFn: () => partagesApi.create(pid, sections, duree, { usage: "voyage", destination: destination.trim() }),
    onSuccess: (l) => {
      setAffiche(l);
      qc.invalidateQueries({ queryKey: ["partages", pid] });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Création impossible" }),
  });
  const arreter = useMutation({
    mutationFn: (id: string) => partagesApi.revoke(pid, id),
    onSuccess: () => {
      setAffiche(null);
      qc.invalidateQueries({ queryKey: ["partages", pid] });
    },
  });

  return (
    <SectionProtegee titre="Voyager avec mon carnet" sousTitre="La structure d'accueil lit votre résumé sans créer de compte.">
      {affiche ? (
        <Carte>
          <View style={{ alignItems: "center", gap: spacing.sm }}>
            <QrCode value={urlPartage(affiche.token)} size={250} />
            <Text style={{ fontWeight: "600" }}>{affiche.destination}</Text>
            <Text style={{ color: colors.mutedForeground }}>Valable jusqu&apos;au {fmtDate(affiche.expiresAt)}</Text>
          </View>
          <Button mode="outlined" onPress={() => Linking.openURL(urlPartage(affiche.token))}>
            Ouvrir le résumé (PDF depuis le navigateur)
          </Button>
          <Button mode="outlined" onPress={() => Share.share({ message: urlPartage(affiche.token) })}>
            Envoyer le lien
          </Button>
          <Button onPress={() => setAffiche(null)}>Terminé</Button>
        </Carte>
      ) : (
        <Carte>
          <TitreSection>Préparer mon départ</TitreSection>
          <Champ label="Destination (pays ou structure d'accueil)" value={destination} onChangeText={setDestination} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {SECTIONS.map((s) => (
              <PressableScale key={s} onPress={() => setSections(sections.includes(s) ? sections.filter((x) => x !== s) : [...sections, s])}>
                <Badge label={s === "Mon accompagnement" ? `${s} · protégée` : s} variant={sections.includes(s) ? "default" : "outline"} />
              </PressableScale>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {DUREES.map((d) => (
              <Button key={d.heures} compact mode={duree === d.heures ? "contained" : "outlined"} onPress={() => setDuree(d.heures)}>
                {d.label}
              </Button>
            ))}
          </View>
          <Button mode="contained" buttonColor={colors.primary} disabled={!destination.trim() || !sections.length || creer.isPending} loading={creer.isPending} onPress={() => creer.mutate()}>
            Créer mon carnet de voyage
          </Button>
        </Carte>
      )}
      <TitreSection>Mes carnets de voyage</TitreSection>
      {voyages.length === 0 && <Vide>Aucun carnet de voyage.</Vide>}
      {voyages.map((l) => (
        <Carte key={l.id}>
          <Ligne titre={l.destination ?? "Voyage"} detail={`${actif(l) ? `Jusqu'au ${fmtDate(l.expiresAt)}` : l.revokedAt ? "Arrêté" : "Expiré"} · ouvert ${l.nbAcces} fois`} />
          {actif(l) && (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Button compact mode="outlined" onPress={() => setAffiche(l)}>
                QR code
              </Button>
              <Button compact textColor={colors.destructive} onPress={() => arreter.mutate(l.id)}>
                Arrêter
              </Button>
            </View>
          )}
        </Carte>
      ))}
    </SectionProtegee>
  );
}
