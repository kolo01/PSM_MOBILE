import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/auth/auth-context";
import { fetchMyPatientProfile } from "@/lib/api/patients";
import { accompagnementApi } from "@/lib/api/vbg";

/** Calcul sans eval : priorité de × et ÷ sur + et −. */
function calculer(expr: string): string {
  const morceaux = [...expr.matchAll(/(\d+(?:[.,]\d+)?)|([+\-×÷])/g)].map((m) => m[0]);
  if (!morceaux.length || !/\d/.test(morceaux[0])) return "0";
  const nombre = (s: string) => parseFloat(s.replace(",", "."));
  const pile = [nombre(morceaux[0])];
  const ops: string[] = [];
  for (let i = 1; i + 1 < morceaux.length; i += 2) {
    const op = morceaux[i];
    const n = nombre(morceaux[i + 1]);
    if (op === "×") pile.push(pile.pop()! * n);
    else if (op === "÷") pile.push(n === 0 ? NaN : pile.pop()! / n);
    else {
      ops.push(op);
      pile.push(n);
    }
  }
  let r = pile[0];
  ops.forEach((op, i) => (r = op === "+" ? r + pile[i + 1] : r - pile[i + 1]));
  return Number.isFinite(r) ? String(Math.round(r * 1e10) / 1e10).replace(".", ",") : "Erreur";
}

const TOUCHES = [
  ["C", "÷", "×", "⌫"],
  ["7", "8", "9", "-"],
  ["4", "5", "6", "+"],
  ["1", "2", "3", "="],
  ["0", ","],
];

/**
 * Camouflage : une vraie calculatrice. Le code personnel puis « = » ouvre « Mon accompagnement » ; toute
 * autre saisie se calcule normalement, sans jamais signaler un code faux. Toutes les sorties rapides y mènent.
 */
export default function CalculatriceScreen() {
  const router = useRouter();
  const { isPatient } = useAuth();
  const [ecran, setEcran] = useState("0");

  const egal = async () => {
    if (/^\d{4,6}$/.test(ecran) && isPatient) {
      try {
        const moi = await fetchMyPatientProfile();
        await accompagnementApi.deverrouiller(moi.id, ecran);
        setEcran("0");
        router.replace("/(tabs)/accompagnement" as never);
        return;
      } catch {
        // Code faux ou espace inactif : calculatrice ordinaire.
      }
    }
    setEcran(calculer(ecran));
  };

  const appuyer = (t: string) => {
    if (t === "C") return setEcran("0");
    if (t === "⌫") return setEcran((e) => (e.length > 1 ? e.slice(0, -1) : "0"));
    if (t === "=") return void egal();
    setEcran((e) => ((e === "0" || e === "Erreur") && /\d/.test(t) ? t : e + t));
  };

  return (
    <SafeAreaView style={styles.fond}>
      <Text style={styles.ecran} numberOfLines={1} adjustsFontSizeToFit accessibilityLiveRegion="polite">
        {ecran}
      </Text>
      <View style={{ gap: 10 }}>
        {TOUCHES.map((rangee, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            {rangee.map((t) => (
              <Pressable
                key={t}
                onPress={() => appuyer(t)}
                style={({ pressed }) => [
                  styles.touche,
                  t === "=" && { backgroundColor: "#f97316" },
                  /[\d,]/.test(t) && { backgroundColor: "#404040" },
                  t === "0" && { flex: 2 },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={styles.texte}>{t}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: "#171717", justifyContent: "flex-end", padding: 16, gap: 16 },
  ecran: { color: "#fff", fontSize: 56, textAlign: "right", fontVariant: ["tabular-nums"] },
  touche: { flex: 1, height: 72, borderRadius: 20, backgroundColor: "#525252", alignItems: "center", justifyContent: "center" },
  texte: { color: "#fff", fontSize: 28, fontWeight: "500" },
});
