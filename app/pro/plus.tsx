import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { AlertCircle, Bell, Building2, CalendarClock, ChevronRight, KeyRound, LogOut, MessagesSquare, ScrollText, Stethoscope } from "lucide-react-native";
import { Linking, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { useAuth } from "@/auth/auth-context";
import { Chargement, useProfilPro } from "@/components/pro/commun";
import { Carte } from "@/components/ui/kit";
import { ChangePinDialog } from "@/components/ui/change-pin-dialog";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { notificationsApi, SITE_URL } from "@/lib/api/carnet";
import { colors, radius, spacing } from "@/theme";

const ENTREES = [
  { icon: CalendarClock, label: "Mes disponibilités", route: "/pro/disponibilites" },
  { icon: Building2, label: "Mes établissements", route: "/pro/etablissements" },
  { icon: MessagesSquare, label: "Messages", route: "/pro/messages" },
  { icon: AlertCircle, label: "Alertes protocoles", route: "/pro/alertes" },
  { icon: Bell, label: "Notifications", route: "/pro/notifications" },
] as const;

export default function PlusPro() {
  const router = useRouter();
  const { logout } = useAuth();
  const { data: pro, isLoading } = useProfilPro();
  const [pin, setPin] = useState(false);
  const { data: notifs } = useQuery({ queryKey: ["pro-notifications"], queryFn: notificationsApi.list, refetchInterval: 60_000 });

  const deconnecter = async () => {
    await logout();
    Toast.show({ type: "success", text1: "Déconnecté" });
    router.replace("/login");
  };

  return (
    <Screen>
      {isLoading ? (
        <Chargement />
      ) : (
        <Carte>
          <View style={s.ligne}>
            <Stethoscope size={20} color={colors.primary} />
            <Text style={s.nom}>{pro?.nom}</Text>
          </View>
          <Text style={s.petit}>{pro?.specialite}</Text>
          <Text style={[s.petit, { fontFamily: "monospace" }]}>{pro?.numeroOrdre}</Text>
          {pro?.email ? <Text style={s.petit}>{pro.email}</Text> : null}
        </Carte>
      )}

      <View style={{ gap: spacing.sm }}>
        {ENTREES.map(({ icon: Icon, label, route }) => (
          <PressableScale key={label} style={s.rangee} onPress={() => router.push(route as never)}>
            <View style={s.ligne}>
              <Icon size={18} color={colors.mutedForeground} />
              <Text style={{ fontSize: 14 }}>
                {label}
                {label === "Notifications" && (notifs?.nonLues ?? 0) > 0 ? ` (${notifs!.nonLues})` : ""}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </PressableScale>
        ))}
        <PressableScale style={s.rangee} onPress={() => setPin(true)}>
          <View style={s.ligne}>
            <KeyRound size={18} color={colors.mutedForeground} />
            <Text style={{ fontSize: 14 }}>Changer mon code PIN</Text>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </PressableScale>
        <PressableScale style={s.rangee} onPress={() => Linking.openURL(`${SITE_URL}/charte-professionnels`)}>
          <View style={s.ligne}>
            <ScrollText size={18} color={colors.mutedForeground} />
            <Text style={{ fontSize: 14 }}>Charte des professionnels</Text>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </PressableScale>
      </View>

      <Text style={s.petit}>
        Consultations, ordonnances, délivrance en pharmacie et validations se font depuis l&apos;espace pro sur le web ({SITE_URL.replace(/^https?:\/\//, "")}).
      </Text>

      <Button
        mode="outlined"
        textColor={colors.destructive}
        style={s.deconnexion}
        icon={() => <LogOut size={16} color={colors.destructive} />}
        onPress={deconnecter}
      >
        Déconnexion
      </Button>
      <ChangePinDialog visible={pin} onDismiss={() => setPin(false)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  nom: { fontSize: 18, fontWeight: "700" },
  petit: { fontSize: 12, color: colors.mutedForeground },
  rangee: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  deconnexion: { borderColor: "rgba(192,0,12,0.4)", marginTop: spacing.md },
});
