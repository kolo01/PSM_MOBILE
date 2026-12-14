import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { PaperProvider } from "react-native-paper";
import Toast from "react-native-toast-message";
import { AuthProvider } from "@/auth/auth-context";
import { SynchroHorsLigne } from "@/components/synchro-hors-ligne";
import { restaurerContenuMasque } from "@/lib/api/vbg";
import { brancherReseau, DUREE_COPIE, garderHorsLigne, persisteur } from "@/lib/copie-locale";
import { colors, paperTheme } from "@/theme";

brancherReseau();
// Réglage « contenu masqué » de « Mon accompagnement » : appliqué dès l'ouverture, avant tout écran.
void restaurerContenuMasque();

const queryClient = new QueryClient({
  defaultOptions: {
    // gcTime ≥ durée de la copie locale, sinon les rubriques sortent du cache avant d'être relues hors ligne.
    queries: { retry: 1, gcTime: DUREE_COPIE },
    // Les écritures partent tout de suite : celles qui peuvent attendre le réseau passent par saisies-hors-ligne.
    mutations: { networkMode: "always" },
  },
});

const persistOptions = {
  persister: persisteur,
  maxAge: DUREE_COPIE,
  buster: "carnet-v1",
  dehydrateOptions: { shouldDehydrateQuery: garderHorsLigne },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={paperTheme}>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <AuthProvider>
              <StatusBar style="dark" />
              <SynchroHorsLigne />
              <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="login" />
                  <Stack.Screen name="register" />
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="pro" />
                  <Stack.Screen name="calculatrice" options={{ animation: "none" }} />
                  <Stack.Screen name="meteo" options={{ animation: "none" }} />
                  <Stack.Screen name="notes" options={{ animation: "none" }} />
                </Stack>
              </SafeAreaView>
              {/* En bas et fermé automatiquement : le message ne recouvre plus l'en-tête « Bonjour … » (A5). */}
              <Toast position="bottom" bottomOffset={90} visibilityTime={2500} />
            </AuthProvider>
          </PersistQueryClientProvider>
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
