import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { MessagesSquare, Send } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, IconButton, Text, TextInput } from "react-native-paper";
import { Chargement, toastErreur, useProfilPro } from "@/components/pro/commun";
import { Badge } from "@/components/ui/badge";
import { Carte, Champ, EcranTitre, Vide, fmtDateHeure } from "@/components/ui/kit";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { messagerieApi, type ConversationResume } from "@/lib/api/carnet";
import { proPatientsApi } from "@/lib/api/pro";
import { colors, radius, spacing } from "@/theme";

/** Messagerie sécurisée avec les patients dont le professionnel a le dossier (rien n'est gardé hors ligne). */
export default function MessagesPro() {
  const qc = useQueryClient();
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const { data: pro } = useProfilPro();
  const { data: conversations = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["pro-conversations"],
    queryFn: messagerieApi.list,
    refetchInterval: 30_000,
  });
  const [active, setActive] = useState<ConversationResume | null>(null);
  const [nouveau, setNouveau] = useState<string | null>(null);

  // Depuis un dossier patient : conversation existante avec ce patient, sinon nouvelle (une fois par patient demandé).
  const [demande, setDemande] = useState<string | undefined>(undefined);
  if (patientId && patientId !== demande && !isLoading) {
    setDemande(patientId);
    const existante = conversations.find((c) => c.patientId === patientId);
    if (existante) setActive(existante);
    else setNouveau(patientId);
  }

  const fermer = () => {
    setActive(null);
    setNouveau(null);
    qc.invalidateQueries({ queryKey: ["pro-conversations"] });
  };

  if (active) return <Fil conversation={active} monUserId={pro?.userId} onRetour={fermer} />;
  if (nouveau !== null)
    return (
      <Nouvelle
        patientInitial={nouveau || null}
        onFin={(c) => {
          fermer();
          if (c) setActive(c);
        }}
      />
    );

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={MessagesSquare} titre="Messages" sousTitre="Échanges sécurisés avec les patients dont vous avez le dossier." />
      <Button mode="contained" onPress={() => setNouveau("")}>
        Nouvelle conversation
      </Button>
      {isLoading && <Chargement />}
      {!isLoading && conversations.length === 0 && <Vide>Aucune conversation.</Vide>}
      {conversations.map((c) => (
        <PressableScale key={c.id} onPress={() => setActive(c)}>
          <Carte>
            <View style={s.row}>
              <Text style={s.nom}>{c.patientNom}</Text>
              {c.nonLus > 0 && <Badge label={String(c.nonLus)} />}
            </View>
            <Text style={{ fontWeight: "600" }}>{c.sujet}</Text>
            <Text style={s.apercu} numberOfLines={1}>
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
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["pro-messages", conversation.id],
    queryFn: () => messagerieApi.messages(conversation.id),
    refetchInterval: 15_000,
  });
  const envoyer = useMutation({
    mutationFn: () => messagerieApi.send(conversation.id, texte.trim()),
    onSuccess: () => {
      setTexte("");
      qc.invalidateQueries({ queryKey: ["pro-messages", conversation.id] });
    },
    onError: (e) => toastErreur(e, "Message non envoyé"),
  });
  return (
    <Screen>
      <Button mode="text" onPress={onRetour} style={{ alignSelf: "flex-start" }}>
        ← Conversations
      </Button>
      <Text style={{ fontSize: 18, fontWeight: "700" }}>{conversation.sujet}</Text>
      <Text style={s.apercu}>{conversation.patientNom}</Text>
      {isLoading && <Chargement />}
      {messages.map((m) => {
        const moi = monUserId ? m.auteurUserId === monUserId : m.auteurRole === "pro";
        return (
          <View key={m.id} style={[s.bulle, moi ? s.moi : s.autre]}>
            <Text style={{ color: moi ? colors.primaryForeground : colors.foreground }}>{m.contenu}</Text>
            <Text style={[s.meta, { color: moi ? "#FFDDDD" : colors.mutedForeground }]}>
              {moi ? "Vous" : m.auteurNom} · {fmtDateHeure(m.createdAt)}
            </Text>
          </View>
        );
      })}
      <View style={s.saisie}>
        <TextInput mode="outlined" dense style={{ flex: 1 }} value={texte} onChangeText={setTexte} placeholder="Votre message…" multiline />
        <IconButton
          icon={() => <Send size={18} color={colors.primary} />}
          accessibilityLabel="Envoyer"
          disabled={!texte.trim() || envoyer.isPending}
          onPress={() => envoyer.mutate()}
        />
      </View>
    </Screen>
  );
}

function Nouvelle({ patientInitial, onFin }: { patientInitial: string | null; onFin: (c?: ConversationResume) => void }) {
  const { data: patients = [], isLoading } = useQuery({ queryKey: ["pro-mes-patients"], queryFn: proPatientsApi.mesPatients });
  const [q, setQ] = useState("");
  const [patientId, setPatientId] = useState<string | null>(patientInitial);
  const [sujet, setSujet] = useState("");
  const [message, setMessage] = useState("");
  const choisi = patients.find((p) => p.patient.id === patientId)?.patient;
  const ouvrir = useMutation({
    mutationFn: () => messagerieApi.open({ patientId: patientId!, sujet: sujet.trim(), message: message.trim() }),
    onSuccess: (c) => onFin(c),
    onError: (e) => toastErreur(e, "Impossible d'ouvrir la conversation"),
  });
  return (
    <Screen>
      <Button mode="text" onPress={() => onFin()} style={{ alignSelf: "flex-start" }}>
        ← Annuler
      </Button>
      <Text style={{ fontSize: 18, fontWeight: "700" }}>Nouvelle conversation</Text>
      {isLoading && <Chargement />}
      {choisi ? (
        <Carte>
          <Text style={{ fontWeight: "600" }}>
            {choisi.prenom} {choisi.nom}
          </Text>
          <Text style={s.apercu}>{choisi.psmId}</Text>
          <Button compact onPress={() => setPatientId(null)} style={{ alignSelf: "flex-start" }}>
            Changer
          </Button>
        </Carte>
      ) : (
        <>
          <Champ label="Rechercher un patient" value={q} onChangeText={setQ} />
          {patients
            .filter(({ patient: p }) => `${p.prenom} ${p.nom} ${p.psmId}`.toLowerCase().includes(q.toLowerCase()))
            .slice(0, 6)
            .map(({ patient: p }) => (
              <PressableScale key={p.id} onPress={() => setPatientId(p.id)} style={s.resultat}>
                <Text style={{ fontWeight: "600" }}>
                  {p.prenom} {p.nom}
                </Text>
                <Text style={s.apercu}>{p.psmId}</Text>
              </PressableScale>
            ))}
        </>
      )}
      <Champ label="Sujet" value={sujet} onChangeText={setSujet} />
      <Champ label="Message" value={message} onChangeText={setMessage} multiline />
      <Button mode="contained" disabled={!patientId || !sujet.trim() || !message.trim() || ouvrir.isPending} loading={ouvrir.isPending} onPress={() => ouvrir.mutate()}>
        Envoyer
      </Button>
    </Screen>
  );
}

const s = StyleSheet.create({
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
