import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { EcranTitre, Vide, fmtDateHeure } from "@/components/ui/kit";
import { notificationsApi } from "@/lib/api/carnet";
import { colors, radius, spacing } from "@/theme";

/** Lien web → écran mobile correspondant. */
const ROUTES: Record<string, string> = {
  "/app/journal": "/(tabs)/journal",
  "/app/acces": "/(tabs)/acces",
  "/app/rdv": "/(tabs)/rdv",
  "/app/ordonnances": "/(tabs)/ordonnances",
  "/app/messages": "/(tabs)/messages",
  "/app/antecedents": "/(tabs)/antecedents",
  "/app/documents": "/(tabs)/documents",
  "/app/grossesse": "/(tabs)/grossesse",
  "/app/dossier": "/(tabs)/dossier",
};

export default function NotificationsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, refetch, isRefetching } = useQuery({ queryKey: ["notifications"], queryFn: notificationsApi.list, refetchInterval: 60_000 });
  const refresh = () => qc.invalidateQueries({ queryKey: ["notifications"] });
  const lire = useMutation({ mutationFn: (id: string) => notificationsApi.read(id), onSuccess: refresh });
  const toutLire = useMutation({ mutationFn: notificationsApi.readAll, onSuccess: refresh });
  const items = data?.items ?? [];

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={Bell} titre="Notifications" sousTitre="Accès à votre dossier, rendez-vous, messages, validations…" />
      {(data?.nonLues ?? 0) > 0 && (
        <Button mode="outlined" onPress={() => toutLire.mutate()}>
          Tout marquer comme lu
        </Button>
      )}
      {items.length === 0 && <Vide>Aucune notification.</Vide>}
      {items.map((n) => (
        <PressableScale
          key={n.id}
          style={[styles.item, !n.lueLe && styles.nonLue]}
          onPress={() => {
            if (!n.lueLe) lire.mutate(n.id);
            const route = n.lien ? ROUTES[n.lien] : undefined;
            if (route) router.push(route as never);
          }}
        >
          <View style={styles.row}>
            {!n.lueLe && <View style={styles.dot} />}
            <Text style={styles.titre}>{n.titre}</Text>
          </View>
          <Text style={styles.msg}>{n.message}</Text>
          <Text style={styles.date}>{fmtDateHeure(n.createdAt)}</Text>
        </PressableScale>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  nonLue: { backgroundColor: "#FFF5F5", borderColor: "#F5C2C2" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  titre: { fontWeight: "600", fontSize: 14, flex: 1 },
  msg: { fontSize: 13, color: colors.mutedForeground },
  date: { fontSize: 11, color: colors.mutedForeground },
});
