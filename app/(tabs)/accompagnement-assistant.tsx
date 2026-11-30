import { useState } from "react";
import { View } from "react-native";
import { Button, Text } from "react-native-paper";
import { useMutation, useQuery } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { Carte, Champ } from "@/components/ui/kit";
import { Select } from "@/components/ui/select";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { ApiError } from "@/lib/api-client";
import { LANGUES_ASSISTANT, accompagnementApi, textesAssistant, useSectionOuverte, type LangueAssistant } from "@/lib/api/vbg";
import { colors, radius, spacing } from "@/theme";

type Msg = { de: "assistant" | "moi"; texte: string };
const DEFAUT = "Celle qui me suit";

/** Assistant (démo) : langue au choix, réponses préparées, demande de rendez-vous transmise à une structure. */
export default function AssistantAccompagnementScreen() {
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: structures = [] } = useQuery({ queryKey: ["accompagnement-structures"], queryFn: accompagnementApi.structures, enabled: ouverte, staleTime: 600_000 });
  const [langue, setLangue] = useState<LangueAssistant>("fr");
  const t = textesAssistant(langue);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [rdv, setRdv] = useState<{ structure: string; creneau: string } | null>(null);
  const lib = (s: (typeof structures)[number]) => `${s.nom} · ${s.ville}`;

  const dire = (moi: string, reponse: string) => setMsgs((m) => [...m, { de: "moi", texte: moi }, { de: "assistant", texte: reponse }]);
  const envoyer = useMutation({
    mutationFn: () =>
      accompagnementApi.demandeRdv(pid, { etablissementId: structures.find((s) => lib(s) === rdv?.structure)?.id, creneau: rdv?.creneau || undefined }),
    onSuccess: () => {
      setMsgs((m) => [...m, { de: "assistant", texte: t.confirme }]);
      setRdv(null);
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Demande non transmise" }),
  });

  return (
    <SectionProtegee titre="Assistant" sousTitre="Il ne remplace pas un professionnel. En cas de danger, appelez le 1308.">
      <Select
        label="Langue"
        value={LANGUES_ASSISTANT.find((l) => l.code === langue)!.libelle}
        options={LANGUES_ASSISTANT.map((l) => l.libelle)}
        onChange={(v) => setLangue(LANGUES_ASSISTANT.find((l) => l.libelle === v)!.code)}
      />
      {t.avertissement && <Text style={{ fontSize: 12, color: colors.warning }}>{t.avertissement}</Text>}
      {[{ de: "assistant" as const, texte: t.accueil }, ...msgs].map((m, i) => (
        <View
          key={i}
          style={{
            alignSelf: m.de === "assistant" ? "flex-start" : "flex-end",
            maxWidth: "85%",
            backgroundColor: m.de === "assistant" ? colors.card : colors.primary,
            borderWidth: m.de === "assistant" ? 1 : 0,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.md,
          }}
        >
          <Text style={{ color: m.de === "assistant" ? colors.foreground : "#fff" }}>{m.texte}</Text>
        </View>
      ))}
      {rdv && (
        <Carte>
          <Select label="Structure" value={rdv.structure || DEFAUT} options={[DEFAUT, ...structures.map(lib)]} onChange={(v) => setRdv({ ...rdv, structure: v === DEFAUT ? "" : v })} />
          <Champ label="Moment souhaité (ex. mardi matin)" value={rdv.creneau} onChangeText={(v) => setRdv({ ...rdv, creneau: v })} />
          <Button mode="contained" buttonColor={colors.primary} loading={envoyer.isPending} disabled={envoyer.isPending} onPress={() => envoyer.mutate()}>
            Transmettre ma demande
          </Button>
        </Carte>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {t.actions.map((a, i) => (
          <Button
            key={a}
            compact
            mode="outlined"
            onPress={() => {
              if (i === 0) {
                dire(a, t.rdv);
                setRdv({ structure: "", creneau: "" });
              } else dire(a, i === 1 ? t.droits : t.aide);
            }}
          >
            {a}
          </Button>
        ))}
      </View>
    </SectionProtegee>
  );
}
