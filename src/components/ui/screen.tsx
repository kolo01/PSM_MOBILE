import { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useHorsLigne } from "@/lib/reseau";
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
  const bandeau = horsLigne ? (
    <View style={styles.horsLigne} accessibilityRole="alert">
      <Text style={styles.horsLigneTexte}>Hors ligne : les appels d&apos;urgence fonctionnent ; vos saisies seront envoyées au retour du réseau.</Text>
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
});
