import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { Plus, Search } from "lucide-react-native";
import { useOuvertureParCode } from "@/components/vbg/ouverture-par-code";

type Note = { id: number; titre: string; texte: string };

// Notes banales de départ ; la personne peut les modifier (aucun contenu de santé n'y est gardé).
const DEPART: Note[] = [
  { id: 1, titre: "Courses", texte: "Riz 5 kg\nHuile\nTomates\nPain\nSavon" },
  { id: 2, titre: "Marché samedi", texte: "Passer chez la couturière\nAcheter du pagne pour la cérémonie" },
  { id: 3, titre: "Recette attiéké poisson", texte: "Attiéké, poisson braisé, oignons, piment, tomate, huile." },
  { id: 4, titre: "À faire", texte: "Payer la facture d'électricité\nRecharger le crédit téléphone" },
];
const CLE = "notes_bloc";

/** Camouflage « Notes » : le code tapé dans la recherche ouvre le carnet ; sinon la recherche filtre les notes. */
export default function NotesScreen() {
  const ouvrir = useOuvertureParCode();
  const [notes, setNotes] = useState<Note[]>(DEPART);
  const [recherche, setRecherche] = useState("");
  const [ouverte, setOuverte] = useState<Note | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(CLE)
      .then((s) => s && setNotes(JSON.parse(s)))
      .catch(() => undefined);
  }, []);
  const enregistrer = (n: Note[]) => {
    setNotes(n);
    SecureStore.setItemAsync(CLE, JSON.stringify(n)).catch(() => undefined);
  };
  const filtre = recherche.trim().toLowerCase();
  const visibles = notes.filter((n) => !filtre || /^\d{4,6}$/.test(filtre) || `${n.titre} ${n.texte}`.toLowerCase().includes(filtre));

  return (
    <SafeAreaView style={styles.fond}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.titre}>Notes</Text>
        <View style={styles.recherche}>
          <Search size={16} color="#737373" />
          <TextInput
            placeholder="Rechercher"
            style={{ flex: 1 }}
            value={recherche}
            onChangeText={setRecherche}
            onSubmitEditing={() => void ouvrir(recherche)}
            returnKeyType="search"
            accessibilityLabel="Rechercher"
          />
        </View>
        {ouverte ? (
          <View style={{ gap: 8 }}>
            <TextInput style={{ fontSize: 20, fontWeight: "600" }} value={ouverte.titre} onChangeText={(t) => setOuverte({ ...ouverte, titre: t })} />
            <TextInput
              multiline
              style={styles.zone}
              value={ouverte.texte}
              onChangeText={(t) => setOuverte({ ...ouverte, texte: t })}
              textAlignVertical="top"
            />
            <Pressable
              style={styles.ok}
              onPress={() => {
                enregistrer(notes.some((n) => n.id === ouverte.id) ? notes.map((n) => (n.id === ouverte.id ? ouverte : n)) : [ouverte, ...notes]);
                setOuverte(null);
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>OK</Text>
            </Pressable>
          </View>
        ) : (
          visibles.map((n) => (
            <Pressable key={n.id} style={styles.carte} onPress={() => setOuverte(n)}>
              <Text style={{ fontWeight: "600" }}>{n.titre}</Text>
              <Text style={{ color: "#737373" }} numberOfLines={1}>
                {n.texte.split("\n")[0]}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
      {!ouverte && (
        <Pressable style={styles.plus} accessibilityLabel="Nouvelle note" onPress={() => setOuverte({ id: Date.now(), titre: "Nouvelle note", texte: "" })}>
          <Plus size={26} color="#fff" />
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: "#fffbeb" },
  titre: { fontSize: 30, fontWeight: "700" },
  recherche: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#e5e5e5", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  carte: { backgroundColor: "#fff", borderRadius: 12, padding: 12, gap: 2 },
  zone: { minHeight: 300, backgroundColor: "#fff", borderRadius: 12, padding: 12 },
  ok: { alignSelf: "flex-start", backgroundColor: "#f59e0b", borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8 },
  plus: { position: "absolute", right: 24, bottom: 32, backgroundColor: "#f59e0b", borderRadius: 999, padding: 16 },
});
