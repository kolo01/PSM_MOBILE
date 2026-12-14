import { Redirect, Tabs } from "expo-router";
import { CalendarDays, Home, Menu, Users } from "lucide-react-native";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "@/auth/auth-context";
import { ConsentementGate } from "@/components/consentement-gate";
import { PinGate } from "@/components/pin-gate";
import { colors } from "@/theme";

/** Espace professionnel de santé : réservé au rôle « pro » (un patient est renvoyé vers son carnet). */
export default function ProLayout() {
  const { hydrated, isPro, isPatient } = useAuth();

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (isPatient) return <Redirect href="/(tabs)/dashboard" />;
  if (!isPro) return <Redirect href="/login" />;

  return (
    <ConsentementGate mode="pro">
      <PinGate>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.mutedForeground,
            tabBarStyle: { borderTopColor: colors.border },
          }}
        >
          <Tabs.Screen name="accueil" options={{ title: "Accueil", tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
          <Tabs.Screen name="rdv" options={{ title: "Mes RDV", tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }} />
          <Tabs.Screen name="patients" options={{ title: "Patients", tabBarIcon: ({ color, size }) => <Users color={color} size={size} /> }} />
          <Tabs.Screen name="plus" options={{ title: "Plus", tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
          <Tabs.Screen name="disponibilites" options={{ href: null }} />
          <Tabs.Screen name="etablissements" options={{ href: null }} />
          <Tabs.Screen name="messages" options={{ href: null }} />
          <Tabs.Screen name="alertes" options={{ href: null }} />
          <Tabs.Screen name="notifications" options={{ href: null }} />
          <Tabs.Screen name="patient/[id]" options={{ href: null }} />
        </Tabs>
      </PinGate>
    </ConsentementGate>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
