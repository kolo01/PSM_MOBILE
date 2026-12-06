import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { PaperProvider } from "react-native-paper";
import Toast from "react-native-toast-message";
import { AuthProvider } from "@/auth/auth-context";
import { colors, paperTheme } from "@/theme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } },
});

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={paperTheme}>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <StatusBar style="dark" />
              <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="login" />
                  <Stack.Screen name="register" />
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="calculatrice" options={{ animation: "none" }} />
                  <Stack.Screen name="meteo" options={{ animation: "none" }} />
                  <Stack.Screen name="notes" options={{ animation: "none" }} />
                </Stack>
              </SafeAreaView>
              {/* En bas et fermé automatiquement : le message ne recouvre plus l'en-tête « Bonjour … » (A5). */}
              <Toast position="bottom" bottomOffset={90} visibilityTime={2500} />
            </AuthProvider>
          </QueryClientProvider>
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
