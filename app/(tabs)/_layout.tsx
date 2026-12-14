import { useEffect } from "react";
import { Redirect, Tabs, useRouter } from "expo-router";
import { CalendarDays, FileText, Home, Menu } from "lucide-react-native";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "@/auth/auth-context";
import { ConsentementGate } from "@/components/consentement-gate";
import { PinGate } from "@/components/pin-gate";
import { colors } from "@/theme";

export default function TabsLayout() {
  const { hydrated, isPatient, isPro } = useAuth();

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (isPro) return <Redirect href="/pro/accueil" />;
  if (!isPatient) return <Redirect href="/login" />;

  return (
    <ConsentementGate>
      <PinGate>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.mutedForeground,
          tabBarStyle: { borderTopColor: colors.border },
        }}
      >
        <Tabs.Screen
          name="dashboard"
          options={{
            title: "Accueil",
            tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="dossier"
          options={{
            title: "Dossier",
            tabBarIcon: ({ color, size }) => (
              <FileText color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="rdv"
          options={{
            title: "RDV",
            tabBarIcon: ({ color, size }) => (
              <CalendarDays color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: "Plus",
            tabBarIcon: ({ color, size }) => <Menu color={color} size={size} />,
          }}
        />
        <Tabs.Screen name="profil" options={{ href: null }} />
        <Tabs.Screen name="ordonnances" options={{ href: null }} />
        <Tabs.Screen name="examens" options={{ href: null }} />
        <Tabs.Screen name="nutrition" options={{ href: null }} />
        <Tabs.Screen name="vaccinations" options={{ href: null }} />
        <Tabs.Screen name="assurances" options={{ href: null }} />
        <Tabs.Screen name="journal" options={{ href: null }} />
        <Tabs.Screen name="acces" options={{ href: null }} />
        <Tabs.Screen name="suivi" options={{ href: null }} />
        <Tabs.Screen name="sante-mentale" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="antecedents" options={{ href: null }} />
        <Tabs.Screen name="grossesse" options={{ href: null }} />
        <Tabs.Screen name="documents" options={{ href: null }} />
        <Tabs.Screen name="messages" options={{ href: null }} />
        <Tabs.Screen name="proches" options={{ href: null }} />
        <Tabs.Screen name="partage" options={{ href: null }} />
        <Tabs.Screen name="soins" options={{ href: null }} />
        <Tabs.Screen name="croissance" options={{ href: null }} />
        <Tabs.Screen name="conditions" options={{ href: null }} />
        <Tabs.Screen name="assistant" options={{ href: null }} />
        <Tabs.Screen name="accompagnement" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-parcours" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-declarer" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-preuves" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-reglages" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-voyager" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-proches" options={{ href: null }} />
        <Tabs.Screen name="accompagnement-assistant" options={{ href: null }} />
        <Tabs.Screen name="sante-femme" options={{ href: null }} />
        <Tabs.Screen name="forfaits" options={{ href: null }} />
      </Tabs>
      </PinGate>
    </ConsentementGate>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
