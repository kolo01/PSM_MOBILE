import { useRouter } from "expo-router";
import {
  Activity,
  Brain,
  ChevronRight,
  FlaskConical,
  History,
  LogOut,
  Pill,
  Salad,
  Shield,
  ShieldCheck,
  Syringe,
  User,
} from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Button, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Screen } from "@/components/ui/screen";
import { useAuth } from "@/auth/auth-context";
import { usePatient } from "@/hooks/use-patient";
import { colors, radius, spacing } from "@/theme";

const ACTIVE_SCREENS = [
  { icon: Pill, label: "Ordonnances", route: "/(tabs)/ordonnances" },
  { icon: FlaskConical, label: "Examens", route: "/(tabs)/examens" },
  { icon: Activity, label: "Mon suivi", route: "/(tabs)/suivi" },
  { icon: Brain, label: "Santé mentale", route: "/(tabs)/sante-mentale" },
  { icon: Salad, label: "Suivi & nutrition", route: "/(tabs)/nutrition" },
  { icon: Syringe, label: "Vaccinations", route: "/(tabs)/vaccinations" },
  { icon: Shield, label: "Assurances", route: "/(tabs)/assurances" },
  { icon: History, label: "Journal", route: "/(tabs)/journal" },
  { icon: ShieldCheck, label: "Mes accès", route: "/(tabs)/acces" },
] as const;

export default function MoreScreen() {
  const { logout } = useAuth();
  const { data: currentPatient } = usePatient();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    Toast.show({ type: "success", text1: "Déconnecté" });
    router.replace("/login");
  };

  return (
    <Screen>
      <View>
        <Text style={styles.title}>
          {currentPatient?.prenom} {currentPatient?.nom}
        </Text>
        <Text style={styles.subtitle}>{currentPatient?.psmId}</Text>
      </View>

      <View style={styles.list}>
        <PressableScale style={styles.row} onPress={() => router.push("/(tabs)/profil")}>
          <View style={styles.rowGap}>
            <User size={18} color={colors.mutedForeground} />
            <Text style={styles.rowLabel}>Profil</Text>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </PressableScale>
        {ACTIVE_SCREENS.map(({ icon: Icon, label, route }) => (
          <PressableScale key={label} style={styles.row} onPress={() => router.push(route)}>
            <View style={styles.rowGap}>
              <Icon size={18} color={colors.mutedForeground} />
              <Text style={styles.rowLabel}>{label}</Text>
            </View>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </PressableScale>
        ))}
      </View>

      <Button
        mode="outlined"
        textColor={colors.destructive}
        style={styles.logoutBtn}
        icon={() => <LogOut size={16} color={colors.destructive} />}
        onPress={handleLogout}
      >
        Déconnexion
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "700" },
  subtitle: { fontSize: 12, color: colors.mutedForeground, fontFamily: "monospace" },
  list: { gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  rowGap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowLabel: { fontSize: 14 },
  logoutBtn: { borderColor: "rgba(192,0,12,0.4)", marginTop: spacing.md },
});
