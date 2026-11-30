import { useState } from "react";
import { Linking, View } from "react-native";
import { Button, Text } from "react-native-paper";
import * as DocumentPicker from "expo-document-picker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { FileLock2 } from "lucide-react-native";
import { Badge } from "@/components/ui/badge";
import { Carte, Champ, TitreSection, Vide, fmtDateHeure } from "@/components/ui/kit";
import { Select } from "@/components/ui/select";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { ApiError, uploadFile } from "@/lib/api-client";
import { accompagnementApi, useSectionOuverte } from "@/lib/api/vbg";
import { colors, spacing } from "@/theme";

/**
 * Mes documents : coffre-fort scellé (horodatage + empreinte SHA-256, jamais modifiable). Les fichiers sont
 * envoyés directement au serveur : rien n'est copié dans la galerie de l'appareil.
 */
export default function PreuvesScreen() {
  const qc = useQueryClient();
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: elements = [], refetch, isRefetching } = useQuery({ queryKey: ["accompagnement-elements", pid], queryFn: () => accompagnementApi.elements(pid), enabled: ouverte });
  const { data: ref } = useQuery({ queryKey: ["accompagnement-ref"], queryFn: accompagnementApi.referentiel, enabled: ouverte, staleTime: 3_600_000 });
  const types = (ref?.typesPreuve ?? []).filter((t) => t.value !== "note_suivi");
  const [form, setForm] = useState<null | { type: string; titre: string; contenu: string }>(null);
  const [fichier, setFichier] = useState<DocumentPicker.DocumentPickerAsset | null>(null);

  const ajouter = useMutation({
    mutationFn: async () => {
      const envoi = fichier ? await uploadFile({ uri: fichier.uri, name: fichier.name, mimeType: fichier.mimeType }) : null;
      return accompagnementApi.ajouterPreuve(pid, {
        type: types.find((t) => t.label === form!.type)?.value ?? "journal",
        titre: form!.titre.trim(),
        contenu: form!.contenu.trim() || undefined,
        fichierUrl: envoi?.url,
        fichierNom: fichier?.name,
      });
    },
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Élément scellé dans votre coffre-fort" });
      setForm(null);
      setFichier(null);
      qc.invalidateQueries({ queryKey: ["accompagnement-elements", pid] });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Ajout impossible" }),
  });

  return (
    <SectionProtegee titre="Mes documents" sousTitre="Chaque élément est horodaté et scellé : il ne peut plus être modifié." refreshing={isRefetching} onRefresh={refetch}>
      {form ? (
        <Carte>
          <TitreSection>Ajouter un élément</TitreSection>
          <Select label="Type" value={form.type} options={types.map((t) => t.label)} onChange={(v) => setForm({ ...form, type: v })} />
          <Champ label="Titre" value={form.titre} onChangeText={(v) => setForm({ ...form, titre: v })} />
          <Champ label="Texte (journal, description)" value={form.contenu} onChangeText={(v) => setForm({ ...form, contenu: v })} multiline />
          <Button
            mode="outlined"
            onPress={async () => {
              const r = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/jpeg", "image/png"], copyToCacheDirectory: true });
              if (!r.canceled && r.assets[0]) setFichier(r.assets[0]);
            }}
          >
            {fichier ? `Fichier : ${fichier.name}` : "Joindre un fichier (facultatif)"}
          </Button>
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm }}>
            <Button onPress={() => setForm(null)}>Annuler</Button>
            <Button
              mode="contained"
              buttonColor={colors.primary}
              disabled={!form.titre.trim() || (!form.contenu.trim() && !fichier) || ajouter.isPending}
              loading={ajouter.isPending}
              onPress={() => ajouter.mutate()}
            >
              Sceller
            </Button>
          </View>
        </Carte>
      ) : (
        <Button mode="contained" buttonColor={colors.primary} onPress={() => setForm({ type: types[0]?.label ?? "", titre: "", contenu: "" })}>
          Ajouter un élément
        </Button>
      )}
      {elements.length === 0 && <Vide>Votre coffre-fort est vide.</Vide>}
      {elements.map((e) => (
        <Carte key={e.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <FileLock2 size={18} color={colors.primary} />
            <Text style={{ fontWeight: "600", flex: 1 }}>{e.titre}</Text>
            <Badge variant="outline" label={e.typeLibelle} />
          </View>
          <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
            {fmtDateHeure(e.createdAt)} · par {e.auteurNom}
            {e.etablissementNom ? ` (${e.etablissementNom})` : ""}
          </Text>
          {e.contenu ? <Text>{e.contenu}</Text> : null}
          {e.fichierUrl ? (
            <Button compact onPress={() => Linking.openURL(e.fichierUrl!)}>
              {e.fichierNom ?? "Ouvrir la pièce jointe"}
            </Button>
          ) : null}
          <Text style={{ fontSize: 10, color: colors.mutedForeground, fontFamily: "monospace" }}>SHA-256 : {e.empreinte}</Text>
        </Carte>
      ))}
    </SectionProtegee>
  );
}
