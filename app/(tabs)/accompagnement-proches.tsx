import { useState } from "react";
import { Share, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { QrCode } from "@/components/ui/qr-code";
import { Carte, Champ, Ligne, TitreSection, Vide, fmtDate } from "@/components/ui/kit";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { ApiError } from "@/lib/api-client";
import { DUREES_PROCHE, partagesApi, urlPartage, type ShareLink } from "@/lib/api/carnet";
import { useSectionOuverte } from "@/lib/api/vbg";
import { colors, spacing } from "@/theme";

// Les proches ne voient jamais les sections protégées : « Mon accompagnement » n'est pas proposé ici.
const SECTIONS = ["Consultations", "Ordonnances", "Examens", "Vaccinations", "Constantes", "Antécédents"];
const actif = (l: ShareLink) => !l.revokedAt && new Date(l.expiresAt) > new Date();

/** Proches de confiance : accès choisi au carnet, retiré à tout moment, sans notification au proche. */
export default function ProchesConfianceScreen() {
  const qc = useQueryClient();
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: liens = [] } = useQuery({ queryKey: ["partages", pid], queryFn: () => partagesApi.list(pid), enabled: ouverte });
  const proches = liens.filter((l) => l.usage === "proche" && actif(l));
  const [f, setF] = useState({ nom: "", lien: "" });
  const [sections, setSections] = useState<string[]>(["Antécédents", "Vaccinations"]);
  const [duree, setDuree] = useState<number>(DUREES_PROCHE[1].heures);
  const [nouveau, setNouveau] = useState<ShareLink | null>(null);
  const ajouter = useMutation({
    mutationFn: () => partagesApi.create(pid, sections, duree, { usage: "proche", beneficiaire: `${f.nom.trim()}${f.lien.trim() ? ` (${f.lien.trim()})` : ""}` }),
    onSuccess: (l) => {
      setNouveau(l);
      setF({ nom: "", lien: "" });
      qc.invalidateQueries({ queryKey: ["partages", pid] });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Ajout impossible" }),
  });
  const retirer = useMutation({
    mutationFn: (id: string) => partagesApi.revoke(pid, id),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Accès coupé immédiatement" });
      qc.invalidateQueries({ queryKey: ["partages", pid] });
    },
  });

  return (
    <SectionProtegee titre="Mes proches de confiance" sousTitre="Ils voient les parties du carnet que vous choisissez, jamais cet espace.">
      {nouveau ? (
        <Carte>
          <View style={{ alignItems: "center", gap: spacing.sm }}>
            <Text style={{ fontWeight: "600" }}>Accès de {nouveau.beneficiaire}</Text>
            <QrCode value={urlPartage(nouveau.token)} size={220} />
          </View>
          <Button mode="outlined" onPress={() => Share.share({ message: urlPartage(nouveau.token) })}>
            Envoyer le lien
          </Button>
          <Button onPress={() => setNouveau(null)}>Terminé</Button>
        </Carte>
      ) : (
        <Carte>
          <TitreSection>Ajouter un proche</TitreSection>
          <Champ label="Nom" value={f.nom} onChangeText={(v) => setF({ ...f, nom: v })} />
          <Champ label="Lien (sœur, ami…)" value={f.lien} onChangeText={(v) => setF({ ...f, lien: v })} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {SECTIONS.map((s) => (
              <PressableScale key={s} onPress={() => setSections(sections.includes(s) ? sections.filter((x) => x !== s) : [...sections, s])}>
                <Badge label={s} variant={sections.includes(s) ? "default" : "outline"} />
              </PressableScale>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {DUREES_PROCHE.map((d) => (
              <Button key={d.heures} compact mode={duree === d.heures ? "contained" : "outlined"} onPress={() => setDuree(d.heures)}>
                {d.label}
              </Button>
            ))}
          </View>
          <Button mode="contained" buttonColor={colors.primary} disabled={!f.nom.trim() || !sections.length || ajouter.isPending} loading={ajouter.isPending} onPress={() => ajouter.mutate()}>
            Donner l&apos;accès
          </Button>
        </Carte>
      )}
      <TitreSection>Proches ayant accès</TitreSection>
      {proches.length === 0 && <Vide>Aucun proche n&apos;a accès à votre carnet.</Vide>}
      {proches.map((l) => (
        <Carte key={l.id}>
          <Ligne titre={l.beneficiaire ?? "Proche"} detail={`${l.sections.join(", ")} · jusqu'au ${fmtDate(l.expiresAt)}`} />
          <Button compact textColor={colors.destructive} disabled={retirer.isPending} onPress={() => retirer.mutate(l.id)}>
            Retirer
          </Button>
        </Carte>
      ))}
      <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Retirer un proche coupe son accès tout de suite. Il n&apos;en est pas prévenu.</Text>
    </SectionProtegee>
  );
}
