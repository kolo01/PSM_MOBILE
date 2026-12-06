import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, Send } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, IconButton, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { Carte, Champ, EcranTitre, Vide, fmtDateHeure } from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import { searchPros, type ProSearchResult } from "@/lib/api/annuaire";
import { messagerieApi, type ConversationResume } from "@/lib/api/carnet";
import { usePatient, useSelfPatient } from "@/hooks/use-patient";
import { colors, radius, spacing } from "@/theme";
import { useHorsLigne } from "@/lib/reseau";
import { annoncerMiseEnAttente, envoyerOuGarder, estEnAttente } from "@/lib/saisies-hors-ligne";

/** Messagerie sécurisée avec les professionnels qui ont accès au dossier. */
export default function MessagesScreen() {
  const qc = useQueryClient();
  const { data: patient } = usePatient();
  const { data: self } = useSelfPatient();
  const { data: conversations = [], refetch, isRefetching } = useQuery({ queryKey: ["conversations"], queryFn: messagerieApi.list, refetchInterval: 30_000 });
  const [active, setActive] = useState<ConversationResume | null>(null);
  const [nouveau, setNouveau] = useState(false);

  if (active) return <Fil conversation={active} monUserId={self?.userId} onRetour={() => { setActive(null); qc.invalidateQueries({ queryKey: ["conversations"] }); }} />;
  if (nouveau && patient) return <Nouvelle patientId={patient.id} onFin={(c) => { setNouveau(false); qc.invalidateQueries({ queryKey: ["conversations"] }); if (c) setActive(c); }} />;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={MessagesSquare} titre="Messages" sousTitre="Échanges sécurisés avec les professionnels qui vous suivent." />
      <Button mode="contained" onPress={() => setNouveau(true)}>
        Nouvelle conversation
      </Button>
      {conversations.length === 0 && <Vide>Aucune conversation.</Vide>}
      {conversations.map((c) => (
        <PressableScale key={c.id} onPress={() => setActive(c)}>
          <Carte>
            <View style={styles.row}>
              <Text style={styles.nom}>{c.proNom}</Text>
              {c.nonLus > 0 && <Badge label={String(c.nonLus)} />}
            </View>
            <Text style={{ fontWeight: "600" }}>{c.sujet}</Text>
            <Text style={styles.apercu} numberOfLines={1}>
              {c.dernierMessage}
            </Text>
          </Carte>
        </PressableScale>
      ))}
    </Screen>
  );
}

function Fil({ conversation, monUserId, onRetour }: { conversation: ConversationResume; monUserId?: string; onRetour: () => void }) {
  const qc = useQueryClient();
  const [texte, setTexte] = useState("");
  const { data: messages = [] } = useQuery({ queryKey: ["messages", conversation.id], queryFn: () => messagerieApi.messages(conversation.id), refetchInterval: 15_000 });
  const horsLigne = useHorsLigne();
  const envoyer = useMutation({
    mutationFn: () => envoyerOuGarder({ type: "message", conversationId: conversation.id, contenu: texte }, horsLigne),
    onSuccess: (r) => {
      if (estEnAttente(r)) annoncerMiseEnAttente();
      setTexte("");
      qc.invalidateQueries({ queryKey: ["messages", conversation.id] });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Message non envoyé" }),
  });
  return (
    <Screen>
      <Button mode="text" onPress={onRetour} style={{ alignSelf: "flex-start" }}>
        ← Conversations
      </Button>
      <Text style={{ fontSize: 18, fontWeight: "700" }}>{conversation.sujet}</Text>
      <Text style={styles.apercu}>
        {conversation.proNom}
        {conversation.proSpecialite ? ` · ${conversation.proSpecialite}` : ""}
      </Text>
      {messages.map((m) => {
        const moi = monUserId ? m.auteurUserId === monUserId : m.auteurRole === "patient";
        return (
          <View key={m.id} style={[styles.bulle, moi ? styles.moi : styles.autre]}>
            <Text style={{ color: moi ? colors.primaryForeground : colors.foreground }}>{m.contenu}</Text>
            <Text style={[styles.meta, { color: moi ? "#FFDDDD" : colors.mutedForeground }]}>
              {moi ? "Vous" : m.auteurNom} · {fmtDateHeure(m.createdAt)}
            </Text>
          </View>
        );
      })}
      <View style={styles.saisie}>
        <TextInput mode="outlined" dense style={{ flex: 1 }} value={texte} onChangeText={setTexte} placeholder="Votre message…" multiline />
        <IconButton icon={() => <Send size={18} color={colors.primary} />} disabled={!texte.trim() || envoyer.isPending} onPress={() => envoyer.mutate()} />
      </View>
    </Screen>
  );
}

function Nouvelle({ patientId, onFin }: { patientId: string; onFin: (c?: ConversationResume) => void }) {
  const [q, setQ] = useState("");
  const [pro, setPro] = useState<ProSearchResult | null>(null);
  const [sujet, setSujet] = useState("");
  const [message, setMessage] = useState("");
  const { data: resultats = [] } = useQuery({ queryKey: ["annuaire-pros", q], queryFn: () => searchPros(q.length > 2 ? { nom: q } : {}), enabled: q.trim().length >= 2 });
  const ouvrir = useMutation({
    mutationFn: () => messagerieApi.open({ proId: pro!.id, patientId, sujet, message }),
    onSuccess: (c) => onFin(c),
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Impossible d'ouvrir la conversation" }),
  });
  return (
    <Screen>
      <Button mode="text" onPress={() => onFin()} style={{ alignSelf: "flex-start" }}>
        ← Annuler
      </Button>
      <Text style={{ fontSize: 18, fontWeight: "700" }}>Nouvelle conversation</Text>
      {pro ? (
        <Carte>
          <Text style={{ fontWeight: "600" }}>{pro.nom}</Text>
          <Text style={styles.apercu}>{pro.specialite}</Text>
          <Button compact onPress={() => setPro(null)}>
            Changer
          </Button>
        </Carte>
      ) : (
        <>
          <Champ label="Rechercher un professionnel" value={q} onChangeText={setQ} />
          {resultats
            .filter((p) => `${p.nom} ${p.specialite}`.toLowerCase().includes(q.toLowerCase()))
            .slice(0, 6)
            .map((p) => (
              <PressableScale key={p.id} onPress={() => setPro(p)} style={styles.resultat}>
                <Text style={{ fontWeight: "600" }}>{p.nom}</Text>
                <Text style={styles.apercu}>
                  {p.specialite} · {p.etablissement ?? p.ville}
                </Text>
              </PressableScale>
            ))}
        </>
      )}
      <Champ label="Sujet" value={sujet} onChangeText={setSujet} />
      <Champ label="Message" value={message} onChangeText={setMessage} multiline />
      <Text style={styles.apercu}>Possible avec votre médecin traitant, un professionnel à qui vous avez donné accès, ou avec qui vous avez rendez-vous.</Text>
      <Button mode="contained" disabled={!pro || !sujet.trim() || !message.trim()} loading={ouvrir.isPending} onPress={() => ouvrir.mutate()}>
        Envoyer
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  nom: { fontWeight: "700", fontSize: 15 },
  apercu: { fontSize: 12, color: colors.mutedForeground },
  bulle: { maxWidth: "85%", padding: spacing.md, borderRadius: radius.lg, gap: 4 },
  moi: { alignSelf: "flex-end", backgroundColor: colors.primary },
  autre: { alignSelf: "flex-start", backgroundColor: colors.muted },
  meta: { fontSize: 10 },
  saisie: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  resultat: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md },
});
