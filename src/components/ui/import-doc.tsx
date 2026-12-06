import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { Button, Checkbox, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react-native";
import Toast from "react-native-toast-message";
import { Champ } from "@/components/ui/kit";
import { Select } from "@/components/ui/select";
import { ApiError, uploadFile } from "@/lib/api-client";
import { documentsApi, type DocType } from "@/lib/api/dossier";
import { usePatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";

const TYPES: { value: DocType; label: string }[] = [
  { value: "ordonnance", label: "Ordonnance papier" },
  { value: "compte_rendu", label: "Compte-rendu de consultation" },
  { value: "biologie", label: "Résultat d'analyse biologique" },
  { value: "imagerie", label: "Résultat d'imagerie (radio, écho, scanner)" },
  { value: "vaccination", label: "Fiche de vaccination" },
  { value: "autre", label: "Autre document médical" },
];

/**
 * Import d'un document papier ou d'une photo (PDF, JPG, PNG), comme ImportDocDialog sur le web :
 * fichier envoyé sur /upload, puis document créé avec le badge « En attente de validation ».
 */
export function ImportDocButton({ defaultType = "ordonnance" }: { defaultType?: DocType }) {
  const qc = useQueryClient();
  const { data: patient } = usePatient();
  const [ouvert, setOuvert] = useState(false);
  const [type, setType] = useState<DocType>(defaultType);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [praticien, setPraticien] = useState("");
  const [note, setNote] = useState("");
  const [fichier, setFichier] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  // Consentement explicite à chaque import (demande Moov du 11/11/2026), jamais pré-coché.
  const [consentement, setConsentement] = useState(false);

  const choisir = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/jpeg", "image/png"], copyToCacheDirectory: true });
    if (!res.canceled && res.assets[0]) setFichier(res.assets[0]);
  };

  const importer = useMutation({
    mutationFn: async () => {
      const f = fichier!;
      const envoi = await uploadFile({ uri: f.uri, name: f.name, mimeType: f.mimeType });
      return documentsApi.create(patient!.id, {
        type,
        date,
        praticien: praticien || undefined,
        note: note || undefined,
        filename: f.name,
        fileUrl: envoi.url,
        consentement,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents", patient?.id] });
      Toast.show({ type: "success", text1: "Document importé", text2: "Badge « En attente de validation » ajouté à votre carnet." });
      setOuvert(false);
      setFichier(null);
      setPraticien("");
      setNote("");
      setConsentement(false);
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec de l'import" }),
  });

  if (!patient) return null;
  return (
    <>
      <Button mode="outlined" icon={() => <Upload size={16} color={colors.primary} />} onPress={() => setOuvert(true)}>
        Importer un document
      </Button>
      <Modal visible={ouvert} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => !importer.isPending && setOuvert(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
            <Text style={{ fontSize: 18, fontWeight: "700" }}>Importer un document</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground }}>
              Photo ou PDF d&apos;un document papier. Il apparaîtra « en attente de validation » jusqu&apos;à ce qu&apos;un professionnel le vérifie.
            </Text>
            <Button mode="outlined" onPress={choisir}>
              {fichier ? `Fichier : ${fichier.name}` : "Choisir un fichier (PDF, JPG, PNG)"}
            </Button>
            <Select
              label="Type de document"
              value={TYPES.find((t) => t.value === type)?.label ?? ""}
              options={TYPES.map((t) => t.label)}
              onChange={(l) => setType(TYPES.find((t) => t.label === l)?.value ?? "autre")}
            />
            <Champ label="Date du document (AAAA-MM-JJ)" value={date} onChangeText={setDate} />
            <Champ label="Praticien (facultatif)" value={praticien} onChangeText={setPraticien} />
            <Champ label="Note (facultatif)" value={note} onChangeText={setNote} multiline />
            <Checkbox.Item
              status={consentement ? "checked" : "unchecked"}
              onPress={() => setConsentement((v) => !v)}
              position="leading"
              color={colors.primary}
              labelStyle={{ fontSize: 13, textAlign: "left" }}
              label="Je confirme ajouter ce document à mon carnet PSM et j'accepte qu'il soit consulté par les professionnels de santé que j'autorise."
            />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm }}>
              <Button onPress={() => setOuvert(false)} disabled={importer.isPending}>
                Annuler
              </Button>
              <Button
                mode="contained"
                buttonColor={colors.primary}
                loading={importer.isPending}
                disabled={!fichier || !consentement || !/^\d{4}-\d{2}-\d{2}$/.test(date) || importer.isPending}
                onPress={() => importer.mutate()}
              >
                Importer
              </Button>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
