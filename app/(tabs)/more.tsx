import { useRouter } from "expo-router";
import { notificationsApi } from "@/lib/api/carnet";
import { useQuery } from "@tanstack/react-query";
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
  Bell,
  ClipboardList,
  FileSignature,
  MessagesSquare,
  Baby,
  Users,
  QrCode,
  HeartHandshake,
  LineChart,
  ScrollText,
  Sparkles,
  Flower2,
  CreditCard,
} from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Button, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { BoutonAide } from "@/components/vbg/section";
import { Screen } from "@/components/ui/screen";
import { useAuth } from "@/auth/auth-context";
import { usePatient } from "@/hooks/use-patient";
import { colors, radius, spacing } from "@/theme";

const ACTIVE_SCREENS = [
  { icon: Bell, label: "Notifications", route: "/(tabs)/notifications" },
  { icon: Sparkles, label: "Assistant PSM", route: "/(tabs)/assistant" },
  { icon: HeartHandshake, label: "Mon accompagnement", route: "/(tabs)/accompagnement" },
  { icon: MessagesSquare, label: "Messages", route: "/(tabs)/messages" },
  {
    icon: ClipboardList,
    label: "Antécédents & allergies",
    route: "/(tabs)/antecedents",
  },
  {
    icon: FileSignature,
    label: "Certificats & comptes rendus",
    route: "/(tabs)/documents",
  },
  { icon: Flower2, label: "Santé de la femme", route: "/(tabs)/sante-femme", si: "femme" },
  { icon: Baby, label: "Grossesse", route: "/(tabs)/grossesse", si: "femme" },
  {
    icon: LineChart,
    label: "Croissance",
    route: "/(tabs)/croissance",
    si: "mineur",
  },
  { icon: CreditCard, label: "Mes forfaits", route: "/(tabs)/forfaits" },
  { icon: Users, label: "Mes proches", route: "/(tabs)/proches" },
  { icon: QrCode, label: "Partager mon carnet", route: "/(tabs)/partage" },
  {
    icon: HeartHandshake,
    label: "Mes soins & mes droits",
    route: "/(tabs)/soins",
  },
  { icon: Pill, label: "Ordonnances", route: "/(tabs)/ordonnances" },
  { icon: FlaskConical, label: "Examens", route: "/(tabs)/examens" },
  { icon: Activity, label: "Mon suivi", route: "/(tabs)/suivi" },
  { icon: Brain, label: "Santé mentale", route: "/(tabs)/sante-mentale" },
  { icon: Salad, label: "Suivi & nutrition", route: "/(tabs)/nutrition" },
  { icon: Syringe, label: "Vaccinations", route: "/(tabs)/vaccinations" },
  { icon: Shield, label: "Assurances", route: "/(tabs)/assurances" },
  { icon: History, label: "Journal", route: "/(tabs)/journal" },
  { icon: ShieldCheck, label: "Mes accès", route: "/(tabs)/acces" },
  {
    icon: ScrollText,
    label: "Conditions et confidentialité",
    route: "/(tabs)/conditions",
  },
] as const;

export default function MoreScreen() {
  const { logout } = useAuth();
  const { data: currentPatient } = usePatient();
  const router = useRouter();
  const { data: notifs } = useQuery({
    queryKey: ["notifications"],
    queryFn: notificationsApi.list,
    refetchInterval: 60_000,
  });
  const nonLues = notifs?.nonLues ?? 0;
  // Même règle que le menu web : grossesse pour les femmes, croissance pour les moins de 18 ans.
  const age = currentPatient?.dateNaissance
    ? (Date.now() - new Date(currentPatient.dateNaissance).getTime()) /
      (365.25 * 86_400_000)
    : 99;
  const ecrans = ACTIVE_SCREENS.filter(
    (e) =>
      !("si" in e) ||
      (e.si === "femme" ? currentPatient?.sexe === "F" : age < 18),
  );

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
        <Text style={styles.subtitle}>
          {currentPatient?.psmId}
          {currentPatient?.tuteurPatientId
            ? ` · carnet de proche (${currentPatient.lienTuteur ?? "proche"})`
            : ""}
          {nonLues > 0 ? ` · ${nonLues} notification(s) non lue(s)` : ""}
        </Text>
      </View>

      <BoutonAide />

      <View style={styles.list}>
        <PressableScale
          style={styles.row}
          onPress={() => router.push("/(tabs)/profil")}
        >
          <View style={styles.rowGap}>
            <User size={18} color={colors.mutedForeground} />
            <Text style={styles.rowLabel}>Profil</Text>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </PressableScale>
        {ecrans.map(({ icon: Icon, label, route }) => (
          <PressableScale
            key={label}
            style={styles.row}
            onPress={() => router.push(route as never)}
          >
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
  subtitle: {
    fontSize: 12,
    color: colors.mutedForeground,
    fontFamily: "monospace",
  },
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
