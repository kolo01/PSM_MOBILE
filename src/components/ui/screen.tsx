import { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/auth/auth-context";
import { useHorsLigne } from "@/lib/reseau";
import { useSaisiesEnAttente } from "@/lib/saisies-hors-ligne";
import { colors, spacing } from "@/theme";

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

/** Wrapper commun : fond + padding cohérents entre écrans (le SafeAreaView est géré par le layout des tabs). */
export function Screen({ children, scroll = true, refreshing, onRefresh }: ScreenProps) {
  const horsLigne = useHorsLigne();
  const { isPro } = useAuth();
  const enAttente = useSaisiesEnAttente();
  const attente =
    enAttente > 0 ? `${enAttente} saisie${enAttente > 1 ? "s" : ""} en attente d'envoi.` : null;
  const bandeau = horsLigne && isPro ? (
    <View style={styles.horsLigne} accessibilityRole="alert">
      <Text style={styles.horsLigneTexte}>
        Hors ligne : l&apos;espace professionnel demande le réseau. Les dossiers de vos patients ne sont pas gardés sur ce téléphone.
      </Text>
    </View>
  ) : horsLigne ? (
    <View style={styles.horsLigne} accessibilityRole="alert">
      <Text style={styles.horsLigneTexte}>
        Hors ligne : vous voyez la dernière copie de votre carnet enregistrée sur ce téléphone. Mesures,
        vaccins, médicaments, antécédents et messages seront envoyés au retour du réseau ; rendez-vous,
        paiements et partages demandent le réseau. Les appels d&apos;urgence fonctionnent.
        {attente ? ` ${attente}` : ""}
      </Text>
    </View>
  ) : attente ? (
    <View style={styles.attente} accessibilityRole="text">
      <Text style={styles.attenteTexte}>Envoi en cours : {attente}</Text>
    </View>
  ) : null;
  if (!scroll)
    return (
      <View style={styles.container}>
        {bandeau}
        {children}
      </View>
    );
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        ) : undefined
      }
    >
      {bandeau}
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  horsLigne: { backgroundColor: colors.warning, borderRadius: 10, padding: spacing.sm },
  horsLigneTexte: { color: colors.warningForeground, fontSize: 12, fontWeight: "600" },
  attente: { backgroundColor: colors.muted, borderRadius: 10, padding: spacing.sm },
  attenteTexte: { color: colors.mutedForeground, fontSize: 12 },
});
