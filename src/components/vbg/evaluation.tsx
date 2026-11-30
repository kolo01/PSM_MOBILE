import { Pressable, View } from "react-native";
import { Text } from "react-native-paper";
import { Star } from "lucide-react-native";
import { Champ } from "@/components/ui/kit";
import { QUESTIONS_EVALUATION, type Evaluation } from "@/lib/api/vbg";
import { colors, radius, spacing } from "@/theme";

export function Etoiles({ value, onChange, taille = 30 }: { value: number; onChange?: (n: number) => void; taille?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 4 }} accessibilityLabel={`Note ${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange?.(n)} accessibilityRole={onChange ? "button" : undefined} accessibilityLabel={`${n} étoile${n > 1 ? "s" : ""}`}>
          <Star size={taille} color={n <= value ? "#f59e0b" : colors.border} fill={n <= value ? "#f59e0b" : "transparent"} />
        </Pressable>
      ))}
    </View>
  );
}

/** Note de 1 à 5 étoiles, les quatre questions de la maquette, commentaire facultatif. */
export function FormulaireEvaluation({ value, onChange }: { value: Evaluation; onChange: (v: Evaluation) => void }) {
  return (
    <View style={{ gap: spacing.md }}>
      <Etoiles value={value.note} onChange={(note) => onChange({ ...value, note })} />
      {QUESTIONS_EVALUATION.map((q) => (
        <View key={q.cle} style={{ gap: 4 }}>
          <Text style={{ fontSize: 14 }}>{q.libelle}</Text>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {[true, false].map((v) => {
              const actif = value[q.cle] === v;
              return (
                <Pressable
                  key={String(v)}
                  onPress={() => onChange({ ...value, [q.cle]: v })}
                  style={{
                    borderWidth: 1,
                    borderColor: actif ? (v ? colors.success : colors.destructive) : colors.border,
                    backgroundColor: actif ? (v ? colors.success : colors.destructive) : "transparent",
                    borderRadius: radius.md,
                    paddingHorizontal: spacing.lg,
                    paddingVertical: 6,
                  }}
                >
                  <Text style={{ color: actif ? "#fff" : colors.foreground }}>{v ? "Oui" : "Non"}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      <Champ label="Commentaire (facultatif)" value={value.commentaire ?? ""} onChangeText={(t) => onChange({ ...value, commentaire: t })} multiline />
    </View>
  );
}
