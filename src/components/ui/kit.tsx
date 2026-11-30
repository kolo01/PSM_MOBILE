// Briques communes des écrans du carnet (en-tête avec retour, carte, ligne, champ texte, état vide).
import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { ChevronLeft, type LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Text, TextInput } from "react-native-paper";
import { PressableScale } from "@/components/ui/pressable-scale";
import { colors, radius, spacing } from "@/theme";

export function EcranTitre({ icon: Icon, titre, sousTitre }: { icon: LucideIcon; titre: string; sousTitre?: string }) {
  const router = useRouter();
  return (
    <View style={{ gap: spacing.sm }}>
      <PressableScale style={s.back} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={s.backText}>Retour</Text>
      </PressableScale>
      <View style={s.titleRow}>
        <Icon size={22} color={colors.primary} />
        <Text style={s.title}>{titre}</Text>
      </View>
      {sousTitre ? <Text style={s.subtitle}>{sousTitre}</Text> : null}
    </View>
  );
}

export function Carte({ children, alerte }: { children: ReactNode; alerte?: boolean }) {
  return <View style={[s.card, alerte && s.cardAlerte]}>{children}</View>;
}

export function TitreSection({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

export function Ligne({ titre, detail }: { titre: string; detail?: string | null }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={s.ligneTitre}>{titre}</Text>
      {detail ? <Text style={s.ligneDetail}>{detail}</Text> : null}
    </View>
  );
}

export function Champ({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
  placeholder,
  secureTextEntry,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  multiline?: boolean;
  keyboardType?: "default" | "numeric" | "phone-pad";
  placeholder?: string;
  secureTextEntry?: boolean;
  maxLength?: number;
}) {
  return (
    <TextInput
      mode="outlined"
      dense
      label={label}
      value={value}
      onChangeText={onChangeText}
      multiline={multiline}
      numberOfLines={multiline ? 4 : 1}
      keyboardType={keyboardType}
      placeholder={placeholder}
      secureTextEntry={secureTextEntry}
      maxLength={maxLength}
      outlineStyle={{ borderRadius: radius.sm }}
    />
  );
}

export function Vide({ children }: { children: ReactNode }) {
  return <Text style={s.vide}>{children}</Text>;
}

export const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
export const fmtDateHeure = (d: string) =>
  new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

const s = StyleSheet.create({
  back: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 22, fontWeight: "700", color: colors.foreground },
  subtitle: { fontSize: 13, color: colors.mutedForeground },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, backgroundColor: colors.card },
  cardAlerte: { borderColor: colors.destructive, backgroundColor: "#FFF5F5" },
  section: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  ligneTitre: { fontSize: 14, fontWeight: "600", color: colors.foreground },
  ligneDetail: { fontSize: 12, color: colors.mutedForeground },
  vide: { fontSize: 13, color: colors.mutedForeground },
});
