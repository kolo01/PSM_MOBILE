import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button, Checkbox, SegmentedButtons, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShieldCheck } from "lucide-react-native";
import { fetchTextesLegaux, fmtVersion, mentionsEditeur, type SectionLegale } from "@/lib/legal";
import { colors, radius, spacing } from "@/theme";

export const useTextesLegaux = () => useQuery({ queryKey: ["legal"], queryFn: fetchTextesLegaux, staleTime: 5 * 60_000 });

export function TexteLegal({ sections }: { sections: SectionLegale[] }) {
  return (
    <View style={{ gap: spacing.md }}>
      {sections.map((s) => (
        <View key={s.titre} style={{ gap: 6 }}>
          <Text style={styles.sectionTitre}>{s.titre}</Text>
          {s.paragraphes.map((p) => (
            <Text key={p} style={styles.paragraphe}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function CaseACocher({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <Pressable style={styles.caseRow} onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <Checkbox.Android status={checked ? "checked" : "unchecked"} onPress={onToggle} color={colors.primary} />
      <Text style={styles.caseTexte}>{children}</Text>
    </Pressable>
  );
}

/**
 * Fenêtre de consentement aux CGU et à la politique de confidentialité (textes lus depuis l'API).
 * Les deux cases doivent être cochées. Elle ne se ferme pas pendant l'envoi, ni du tout quand
 * `obligatoire` (nouvelle version à accepter) : seule la sortie proposée (`onRefuser`) permet d'en sortir.
 */
export function ConsentementModal({
  visible,
  onDismiss,
  onAccept,
  pending,
  obligatoire = false,
  titre = "Avant de créer votre carnet",
  description = "Lisez les conditions d'utilisation et la politique de confidentialité, puis donnez votre accord.",
  libelleAccepter = "J'accepte et je crée mon carnet",
  libelleRefus = "Annuler",
  mode = "patient",
}: {
  /** « pro » : charte des professionnels, une seule case à cocher. */
  mode?: "patient" | "pro";
  visible: boolean;
  onDismiss: () => void;
  onAccept: (version: string) => void;
  pending?: boolean;
  obligatoire?: boolean;
  titre?: string;
  description?: string;
  libelleAccepter?: string;
  libelleRefus?: string;
}) {
  const { data: textes, isError, refetch } = useTextesLegaux();
  const [onglet, setOnglet] = useState<"cgu" | "rgpd">("cgu");
  const [cgu, setCgu] = useState(false);
  const [rgpd, setRgpd] = useState(false);
  const mention = mentionsEditeur(textes?.editeur)[0];
  const pro = mode === "pro";
  const pret = pro ? cgu : cgu && rgpd;
  const version = textes ? (pro ? textes.versionCharte : textes.versionConditions) : "";

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => !pending && !obligatoire && onDismiss()}>
      <SafeAreaView style={styles.flex} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <View style={styles.titreRow}>
            <ShieldCheck size={22} color={colors.primary} />
            <Text style={styles.titre}>{titre}</Text>
          </View>
          <Text style={styles.sousTitre}>{description}</Text>
          {!pro && (
            <SegmentedButtons
              value={onglet}
              onValueChange={(v) => setOnglet(v as "cgu" | "rgpd")}
              buttons={[
                { value: "cgu", label: "Conditions" },
                { value: "rgpd", label: "Confidentialité" },
              ]}
            />
          )}
        </View>

        <ScrollView style={styles.texte} contentContainerStyle={{ padding: spacing.lg }}>
          {textes ? (
            <TexteLegal sections={pro ? textes.charte : onglet === "cgu" ? textes.conditions : textes.confidentialite} />
          ) : isError ? (
            <View style={{ alignItems: "center", gap: spacing.sm }}>
              <Text style={styles.paragraphe}>Impossible de charger les textes. Vérifiez votre connexion.</Text>
              <Button mode="outlined" onPress={() => refetch()}>
                Réessayer
              </Button>
            </View>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </ScrollView>

        <View style={styles.footer}>
          {pro ? (
            <CaseACocher checked={cgu} onToggle={() => setCgu(!cgu)}>
              J&apos;ai lu et j&apos;accepte la charte des professionnels de santé de Pass Santé Mousso (secret médical,
              accès aux dossiers sur consentement ou motif légitime, traçabilité).
            </CaseACocher>
          ) : (
            <>
              <CaseACocher checked={cgu} onToggle={() => setCgu(!cgu)}>
                J&apos;ai lu et j&apos;accepte les conditions générales d&apos;utilisation de Pass Santé Mousso.
              </CaseACocher>
              <CaseACocher checked={rgpd} onToggle={() => setRgpd(!rgpd)}>
                Je consens expressément au traitement de mes données personnelles et de santé selon la politique de
                confidentialité. Je peux retirer ce consentement à tout moment.
              </CaseACocher>
            </>
          )}
          {textes && (
            <Text style={styles.version}>
              Version du {fmtVersion(version)}
              {mention ? ` · ${mention}` : ""}
            </Text>
          )}
          <Button
            mode="contained"
            buttonColor={colors.primary}
            disabled={!textes || !pret || pending}
            loading={pending}
            onPress={() => textes && onAccept(version)}
          >
            {libelleAccepter}
          </Button>
          <Button onPress={onDismiss} disabled={pending}>
            {libelleRefus}
          </Button>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.lg, gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  titreRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  titre: { fontSize: 18, fontWeight: "700", flex: 1 },
  sousTitre: { fontSize: 13, color: colors.mutedForeground },
  texte: { flex: 1 },
  sectionTitre: { fontWeight: "700", fontSize: 14 },
  paragraphe: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  footer: {
    padding: spacing.lg,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  caseRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xs },
  caseTexte: { flex: 1, fontSize: 13, paddingTop: 8 },
  version: { fontSize: 11, color: colors.mutedForeground },
});
