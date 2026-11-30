import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Cloud, CloudRain, CloudSun, Droplets, Search, Sun, Wind } from "lucide-react-native";
import { useOuvertureParCode } from "@/components/vbg/ouverture-par-code";

// Fausse application météo : prévisions plausibles mais fictives, stables pour une ville et un jour donnés.
const CIEUX = [
  { icone: Sun, libelle: "Ensoleillé" },
  { icone: CloudSun, libelle: "Éclaircies" },
  { icone: Cloud, libelle: "Nuageux" },
  { icone: CloudRain, libelle: "Averses" },
];
const JOURS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];

function hache(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}

function previsions(ville: string) {
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.now() + i * 86_400_000);
    const h = hache(`${ville.toLowerCase()}|${d.toISOString().slice(0, 10)}`);
    return { jour: i === 0 ? "Aujourd'hui" : JOURS[d.getDay()], ciel: CIEUX[h % CIEUX.length], max: 28 + (h % 6), min: 22 + (h % 4), pluie: (h >> 3) % 70, vent: 8 + ((h >> 5) % 15) };
  });
}

/** Camouflage « Météo » : le code tapé dans « Rechercher une ville » ouvre le carnet ; toute autre recherche affiche une ville. */
export default function MeteoScreen() {
  const ouvrir = useOuvertureParCode();
  const [ville, setVille] = useState("Abidjan");
  const [recherche, setRecherche] = useState("");
  const jours = previsions(ville);
  const auj = jours[0];
  const Icone = auj.ciel.icone;

  const chercher = async () => {
    const q = recherche.trim();
    if (!q) return;
    if (await ouvrir(q)) return;
    setVille(/^\d+$/.test(q) ? "Abidjan" : q.charAt(0).toUpperCase() + q.slice(1));
    setRecherche("");
  };

  return (
    <SafeAreaView style={styles.fond}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
        <View style={styles.recherche}>
          <Search size={16} color="#fff" />
          <TextInput
            placeholder="Rechercher une ville"
            placeholderTextColor="rgba(255,255,255,0.7)"
            style={{ flex: 1, color: "#fff" }}
            value={recherche}
            onChangeText={setRecherche}
            onSubmitEditing={chercher}
            returnKeyType="search"
            accessibilityLabel="Rechercher une ville"
          />
        </View>
        <View style={{ alignItems: "center", gap: 4 }}>
          <Text style={styles.texte}>{ville}</Text>
          <Text style={[styles.texte, { fontSize: 72, fontWeight: "200" }]}>{auj.max}°</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icone size={18} color="#fff" />
            <Text style={styles.texte}>
              {auj.ciel.libelle} · min. {auj.min}°
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={styles.tuile}>
            <Droplets size={16} color="#fff" />
            <Text style={styles.texte}>Pluie {auj.pluie} %</Text>
          </View>
          <View style={styles.tuile}>
            <Wind size={16} color="#fff" />
            <Text style={styles.texte}>Vent {auj.vent} km/h</Text>
          </View>
        </View>
        <View style={{ backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 18 }}>
          {jours.slice(1).map((j) => {
            const I = j.ciel.icone;
            return (
              <View key={j.jour + j.max} style={styles.ligne}>
                <Text style={[styles.texte, { width: 90 }]}>{j.jour}</Text>
                <I size={18} color="#fff" />
                <Text style={styles.texte}>
                  {j.min}° / {j.max}°
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: "#0284c7" },
  texte: { color: "#fff", fontSize: 16 },
  recherche: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  tuile: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 18, padding: 12 },
  ligne: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
});
