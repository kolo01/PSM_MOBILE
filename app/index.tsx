import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "@/auth/auth-context";
import { lireCamouflage, type Camouflage } from "@/lib/api/vbg";
import { colors } from "@/theme";

export default function Index() {
  const { hydrated, isPatient, isPro } = useAuth();
  const [camouflage, setCamouflage] = useState<Camouflage | null>(null);
  useEffect(() => {
    lireCamouflage().then(setCamouflage);
  }, []);

  if (!hydrated || camouflage === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Camouflage activé : l'appli s'ouvre toujours sur la calculatrice (code puis « = » pour entrer).
  // Un professionnel connecté sur cet appareil n'est pas concerné par le camouflage du carnet.
  if (isPro) return <Redirect href="/pro/accueil" />;
  if (camouflage !== "aucun") return <Redirect href={`/${camouflage}` as never} />;
  return <Redirect href={isPatient ? "/(tabs)/dashboard" : "/login"} />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
