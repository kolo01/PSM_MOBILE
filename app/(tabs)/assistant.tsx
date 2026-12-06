import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { IconButton, Text, TextInput } from "react-native-paper";
import { Sparkles } from "lucide-react-native";
import { EcranTitre } from "@/components/ui/kit";
import { usePatient } from "@/hooks/use-patient";
import { ordonnancesApi, rdvApi, type Ordonnance, type Rdv } from "@/lib/api/dossier";
import { colors, radius, spacing } from "@/theme";

import { fmtDate, fmtDateHeure } from "@/lib/format";
type Msg = { from: "ai" | "user"; text: string };

/** Mêmes réponses que l'assistant du web (src/components/ai.tsx) : uniquement à partir du carnet. */
function repondre(q: string, prenom: string, ordonnances: Ordonnance[], rdvs: Rdv[]): string {
  const t = q.toLowerCase();
  if (/(diagnos|grave|que faire)/.test(t))
    return "Je ne peux pas évaluer vos symptômes. Consultez votre médecin ou rendez-vous aux urgences si nécessaire.";
  if (/(amlodipine|médicament|heure|posologie|prendre)/.test(t)) {
    const o = ordonnances[0];
    if (!o) return "Aucune ordonnance enregistrée dans votre carnet.";
    return `D'après votre dernière ordonnance (${fmtDate(o.date)}, prescrite par ${o.prescripteur}) : ${o.medicaments.map((m) => `${m.nom} — ${m.posologie}`).join(" ; ")}.`;
  }
  if (/(rendez|rdv|prochain)/.test(t)) {
    const next = rdvs.find((r) => r.statut === "Confirmé");
    return next
      ? `Votre prochain RDV : ${fmtDateHeure(next.date)} avec ${next.professionnel} (${next.specialite}) — ${next.etablissement}.`
      : "Aucun RDV confirmé pour le moment.";
  }
  if (/hba1c/.test(t))
    return "L'HbA1c (hémoglobine glyquée) reflète votre glycémie moyenne sur les 3 derniers mois. Objectif habituel pour un diabétique : moins de 7 %.";
  if (/(tension|tensiomètre|mesurer)/.test(t))
    return "Pour mesurer votre tension : asseyez-vous au calme 5 min, bras posé à hauteur du cœur, faites 2 mesures à 1 min d'intervalle, notez la moyenne dans « Mes constantes ».";
  return `Bonjour ${prenom}. Je peux vous aider sur vos médicaments, vos RDV, vos protocoles et expliquer des termes médicaux. Que souhaitez-vous savoir ?`;
}

export default function AssistantScreen() {
  const { data: patient } = usePatient();
  const pid = patient?.id ?? "";
  const { data: ordonnances = [] } = useQuery({ queryKey: ["ordonnances", pid], queryFn: () => ordonnancesApi.list(pid), enabled: !!pid });
  const { data: rdvs = [] } = useQuery({ queryKey: ["rdv", pid], queryFn: () => rdvApi.list(pid), enabled: !!pid });
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [v, setV] = useState("");
  const scroll = useRef<ScrollView>(null);
  const prenom = patient?.prenom ?? "";
  const tous: Msg[] = [
    { from: "ai", text: `Bonjour ${prenom}. Je suis l'Assistant PSM. Je réponds uniquement à partir des données de votre carnet. Je ne remplace pas votre médecin.` },
    ...msgs,
  ];

  const envoyer = () => {
    const q = v.trim();
    if (!q) return;
    setMsgs((m) => [...m, { from: "user", text: q }]);
    setV("");
    setTimeout(() => {
      setMsgs((m) => [...m, { from: "ai", text: repondre(q, prenom, ordonnances, rdvs) }]);
      scroll.current?.scrollToEnd({ animated: true });
    }, 400);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
        <EcranTitre icon={Sparkles} titre="Assistant PSM" sousTitre="Limité aux données de votre carnet · ne remplace pas votre médecin" />
        {tous.map((m, i) => (
          <View key={i} style={[styles.bulle, m.from === "ai" ? styles.ai : styles.user]}>
            <Text style={{ color: m.from === "ai" ? colors.foreground : "#fff", fontSize: 14 }}>{m.text}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.saisie}>
        <TextInput
          mode="outlined"
          dense
          style={{ flex: 1 }}
          value={v}
          onChangeText={setV}
          onSubmitEditing={envoyer}
          placeholder="Posez votre question…"
          returnKeyType="send"
        />
        <IconButton icon="send" mode="contained" containerColor={colors.primary} iconColor="#fff" onPress={envoyer} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bulle: { maxWidth: "85%", borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  ai: { alignSelf: "flex-start", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  user: { alignSelf: "flex-end", backgroundColor: colors.primary },
  saisie: { flexDirection: "row", alignItems: "center", gap: spacing.xs, padding: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
});
