import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { Chargement } from "@/components/pro/commun";
import { EcranTitre, Vide, fmtDateHeure } from "@/components/ui/kit";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { notificationsApi } from "@/lib/api/carnet";
import { colors, radius, spacing } from "@/theme";

/** Lien web de l'espace pro → écran mobile correspondant. */
const ROUTES: Record<string, string> = {
  "/pro/rdv": "/pro/rdv",
  "/pro/dashboard": "/pro/accueil",
  "/pro/patients": "/pro/patients",
  "/pro/messages": "/pro/messages",
  "/pro/alertes": "/pro/alertes",
  "/pro/etablissements": "/pro/etablissements",
  "/pro/disponibilites": "/pro/disponibilites",
};

export default function NotificationsPro() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["pro-notifications"], queryFn: notificationsApi.list, refetchInterval: 60_000 });
  const rafraichir = () => qc.invalidateQueries({ queryKey: ["pro-notifications"] });
  const lire = useMutation({ mutationFn: (id: string) => notificationsApi.read(id), onSuccess: rafraichir });
  const toutLire = useMutation({ mutationFn: notificationsApi.readAll, onSuccess: rafraichir });
  const items = data?.items ?? [];

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={Bell} titre="Notifications" sousTitre="Rendez-vous, rattachements, messages, accès aux dossiers…" />
      {(data?.nonLues ?? 0) > 0 && (
        <Button mode="outlined" onPress={() => toutLire.mutate()}>
          Tout marquer comme lu
        </Button>
      )}
      {isLoading && <Chargement />}
      {!isLoading && items.length === 0 && <Vide>Aucune notification.</Vide>}
      {items.map((n) => (
        <PressableScale
          key={n.id}
          style={[s.item, !n.lueLe && s.nonLue]}
          onPress={() => {
            if (!n.lueLe) lire.mutate(n.id);
            const route = n.lien ? ROUTES[n.lien.split("?")[0]] : undefined;
            if (route) router.push(route as never);
          }}
        >
          <View style={s.row}>
            {!n.lueLe && <View style={s.dot} />}
            <Text style={s.titre}>{n.titre}</Text>
          </View>
          <Text style={s.msg}>{n.message}</Text>
          <Text style={s.date}>{fmtDateHeure(n.createdAt)}</Text>
        </PressableScale>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  item: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  nonLue: { backgroundColor: "#FFF5F5", borderColor: "#F5C2C2" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  titre: { fontWeight: "600", fontSize: 14, flex: 1 },
  msg: { fontSize: 13, color: colors.mutedForeground },
  date: { fontSize: 11, color: colors.mutedForeground },
});
