// Briques de l'espace professionnel : profil, chargement, puces de choix, statut de RDV.
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { PressableScale } from "@/components/ui/pressable-scale";
import { ApiError } from "@/lib/api-client";
import { fetchMonProfilPro, type ProRdvStatut } from "@/lib/api/pro";
import { colors, radius, spacing } from "@/theme";

/** Profil du professionnel connecté (clé « pro-… » : jamais gardée hors ligne). */
export const useProfilPro = () => useQuery({ queryKey: ["pro-me"], queryFn: fetchMonProfilPro, staleTime: 5 * 60_000 });

export const toastErreur = (e: unknown, defaut = "Action impossible") =>
  Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : defaut });

/** Indicateur visible pendant le chargement : jamais d'écran vide. */
export function Chargement({ texte = "Chargement…" }: { texte?: string }) {
  return (
    <View style={s.chargement} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.primary} />
      <Text style={s.chargementTexte}>{texte}</Text>
    </View>
  );
}

/** Rangée de puces à choix unique, défilable horizontalement. */
export function Puces<T extends string | number>({
  options,
  valeur,
  onChange,
  libelle,
}: {
  options: readonly T[];
  valeur: T;
  onChange: (v: T) => void;
  libelle?: (v: T) => string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.puces}>
      {options.map((o) => {
        const actif = o === valeur;
        return (
          <PressableScale
            key={String(o)}
            scaleTo={0.95}
            onPress={() => onChange(o)}
            style={[s.puce, actif && s.puceActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: actif }}
          >
            <Text style={[s.puceTexte, actif && s.puceTexteActif]}>{libelle ? libelle(o) : String(o)}</Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const COULEUR_STATUT: Record<ProRdvStatut, { fond: string; texte: string }> = {
  "En attente": { fond: colors.muted, texte: colors.foreground },
  Confirmé: { fond: "#FCE5E6", texte: colors.primary },
  "Patient arrivé": { fond: "#E4F7EC", texte: colors.success },
  "En consultation": { fond: "#FCF1E3", texte: colors.warning },
  Effectué: { fond: colors.secondary, texte: colors.secondaryForeground },
  Absent: { fond: "#FCE5E6", texte: colors.destructive },
  Annulé: { fond: "#FCE5E6", texte: colors.destructive },
};

export function PastilleStatut({ statut }: { statut: ProRdvStatut }) {
  const c = COULEUR_STATUT[statut] ?? COULEUR_STATUT["En attente"];
  return (
    <View style={[s.pastille, { backgroundColor: c.fond }]}>
      <Text style={[s.pastilleTexte, { color: c.texte }]}>{statut}</Text>
    </View>
  );
}

export function Stat({ label, valeur, onPress, alerte }: { label: string; valeur: number | string; onPress?: () => void; alerte?: boolean }) {
  return (
    <PressableScale onPress={onPress} style={[s.stat, alerte && s.statAlerte]} accessibilityRole="button">
      <Text style={s.statValeur}>{valeur}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </PressableScale>
  );
}

export function Rangee({ children }: { children: ReactNode }) {
  return <View style={s.rangee}>{children}</View>;
}

const s = StyleSheet.create({
  chargement: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.lg, justifyContent: "center" },
  chargementTexte: { color: colors.mutedForeground, fontSize: 13 },
  puces: { gap: spacing.xs, paddingVertical: 2 },
  puce: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  puceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  puceTexte: { fontSize: 13, color: colors.foreground },
  puceTexteActif: { color: colors.primaryForeground, fontWeight: "600" },
  pastille: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  pastilleTexte: { fontSize: 11, fontWeight: "700" },
  stat: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, gap: 2, backgroundColor: colors.card },
  statAlerte: { borderColor: colors.destructive },
  statValeur: { fontSize: 24, fontWeight: "800", color: colors.foreground },
  statLabel: { fontSize: 12, color: colors.mutedForeground },
  rangee: { flexDirection: "row", gap: spacing.sm },
});
