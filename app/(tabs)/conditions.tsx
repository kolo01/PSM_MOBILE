import { useState } from "react";
import { ScrollText } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";
import { Button, SegmentedButtons, Text } from "react-native-paper";
import { Screen } from "@/components/ui/screen";
import { Carte, EcranTitre } from "@/components/ui/kit";
import {
  TexteLegal,
  useTextesLegaux,
} from "@/components/ui/consentement-modal";
import { fmtVersion, mentionsEditeur } from "@/lib/legal";
import { colors, spacing } from "@/theme";

type Doc = "conditions" | "confidentialite";

/** Relecture des conditions d'utilisation et de la politique de confidentialité en vigueur (lues depuis l'API). */
export default function ConditionsScreen() {
  const { data: textes, isError, refetch, isRefetching } = useTextesLegaux();
  const [doc, setDoc] = useState<Doc>("conditions");
  const mentions = mentionsEditeur(textes?.editeur);

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre
        icon={ScrollText}
        titre="Conditions et confidentialité"
        sousTitre={
          textes
            ? `Version du ${fmtVersion(textes.versionConditions)}`
            : undefined
        }
      />
      <SegmentedButtons
        value={doc}
        onValueChange={(v) => setDoc(v as Doc)}
        buttons={[
          { value: "conditions", label: "Conditions" },
          { value: "confidentialite", label: "Confidentialité" },
        ]}
      />
      <Carte>
        {textes ? (
          <TexteLegal sections={textes[doc]} />
        ) : isError ? (
          <View style={{ alignItems: "center", gap: spacing.sm }}>
            <Text style={{ color: colors.mutedForeground }}>
              Impossible de charger les textes. Vérifiez votre connexion.
            </Text>
            <Button mode="outlined" onPress={() => refetch()}>
              Réessayer
            </Button>
          </View>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </Carte>
      {mentions.length > 0 && (
        <View style={{ gap: 2 }}>
          {mentions.map((m) => (
            <Text
              key={m}
              style={{ fontSize: 11, color: colors.mutedForeground }}
            >
              {m}
            </Text>
          ))}
        </View>
      )}
    </Screen>
  );
}
