import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSignature } from "lucide-react-native";
import { View } from "react-native";
import { Button, Text } from "react-native-paper";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { QrCode } from "@/components/ui/qr-code";
import { Screen } from "@/components/ui/screen";
import { Carte, EcranTitre, Ligne, Vide, fmtDate } from "@/components/ui/kit";
import { SITE_URL, TYPES_DOCUMENT, documentsMedicauxApi, type DocumentMedical } from "@/lib/api/carnet";
import { usePatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";

/** Certificats, comptes rendus et lettres signés par les professionnels, avec QR de vérification. */
export default function DocumentsScreen() {
  const { data: patient } = usePatient();
  const pid = patient?.id ?? "";
  const { data: docs = [], refetch, isRefetching } = useQuery({ queryKey: ["documents-medicaux", pid], queryFn: () => documentsMedicauxApi.list(pid), enabled: !!pid });
  const [vu, setVu] = useState<DocumentMedical | null>(null);
  if (!patient) return null;

  if (vu) {
    return (
      <Screen>
        <Button mode="text" onPress={() => setVu(null)} style={{ alignSelf: "flex-start" }}>
          ← Tous les documents
        </Button>
        <Text style={{ fontSize: 20, fontWeight: "700" }}>{vu.titre}</Text>
        <Text style={{ color: colors.mutedForeground }}>
          {TYPES_DOCUMENT[vu.type] ?? vu.type} du {fmtDate(vu.date)}
        </Text>
        <Carte>
          <Text style={{ lineHeight: 20 }}>{vu.contenu}</Text>
        </Carte>
        <Ligne titre={vu.auteurNom} detail={vu.auteurSpecialite} />
        <View style={{ alignItems: "center", gap: spacing.sm }}>
          <QrCode value={`${SITE_URL}/verification/${vu.empreinte}`} size={160} />
          <Text style={{ fontSize: 11, color: colors.mutedForeground, textAlign: "center" }}>
            Scannez pour vérifier l&apos;authenticité du document
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={FileSignature} titre="Certificats & comptes rendus" sousTitre="Documents signés par vos professionnels de santé." />
      {docs.length === 0 && <Vide>Aucun certificat ni compte rendu.</Vide>}
      {docs.map((d) => (
        <PressableScale key={d.id} onPress={() => setVu(d)}>
          <Carte>
            <Ligne titre={d.titre} detail={`${fmtDate(d.date)} · ${d.auteurNom}`} />
            <Badge variant="outline" label={TYPES_DOCUMENT[d.type] ?? d.type} />
          </Carte>
        </PressableScale>
      ))}
    </Screen>
  );
}
