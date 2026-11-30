import { useState } from "react";
import { useRouter } from "expo-router";
import { Button } from "react-native-paper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { Carte, Champ, TitreSection } from "@/components/ui/kit";
import { Select } from "@/components/ui/select";
import { SectionProtegee, useAccompagnement } from "@/components/vbg/section";
import { FormulaireEvaluation } from "@/components/vbg/evaluation";
import { ApiError } from "@/lib/api-client";
import { accompagnementApi, useSectionOuverte, type Evaluation } from "@/lib/api/vbg";
import { mettreEnAttente } from "@/lib/file-attente";
import { useHorsLigne } from "@/lib/reseau";
import { colors } from "@/theme";

const AUTRE = "Autre structure…";

/** Déclarer une prestation reçue, puis (facultatif) l'évaluer. */
export default function DeclarerScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { pid, etat } = useAccompagnement();
  const ouverte = useSectionOuverte() && !!etat.data?.actif;
  const { data: ref } = useQuery({ queryKey: ["accompagnement-ref"], queryFn: accompagnementApi.referentiel, enabled: ouverte, staleTime: 3_600_000 });
  const { data: structures = [] } = useQuery({ queryKey: ["accompagnement-structures"], queryFn: accompagnementApi.structures, enabled: ouverte, staleTime: 600_000 });
  const [f, setF] = useState({ type: "", structure: "", autre: "", date: new Date().toISOString().slice(0, 10), quiAOriente: "" });
  const [evaluation, setEvaluation] = useState<Evaluation>({ note: 0 });
  const libStructure = (s: (typeof structures)[number]) => `${s.nom} · ${s.ville}`;
  const horsLigne = useHorsLigne();

  const envoyer = useMutation({
    mutationFn: async () => {
      const s = structures.find((x) => libStructure(x) === f.structure);
      const d = {
        type: ref!.typesPrestation.find((t) => t.label === f.type)!.value,
        date: f.date,
        ...(s ? { etablissementId: s.id } : { etablissementNom: f.autre.trim() }),
        quiAOriente: f.quiAOriente || undefined,
        evaluation: evaluation.note > 0 ? evaluation : undefined,
      };
      // Sans réseau : gardée chiffrée sur l'appareil, envoyée au retour du réseau.
      if (horsLigne) return { attente: await mettreEnAttente(pid, d) };
      await accompagnementApi.declarer(pid, d);
      return { attente: 0 };
    },
    onSuccess: (r) => {
      Toast.show({ type: "success", text1: r.attente ? "Enregistrée : envoi au retour du réseau" : "Enregistré et envoyé" });
      qc.invalidateQueries({ queryKey: ["accompagnement-parcours", pid] });
      router.replace("/(tabs)/accompagnement-parcours" as never);
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Envoi impossible" }),
  });
  const pret = f.type && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && (f.structure === AUTRE ? f.autre.trim() : f.structure);

  return (
    <SectionProtegee titre="Déclarer une prestation">
      <Carte>
        <TitreSection>Le service reçu</TitreSection>
        <Select label="Type de service" value={f.type} options={ref?.typesPrestation.map((t) => t.label) ?? []} onChange={(v) => setF({ ...f, type: v })} />
        <Select label="Structure" value={f.structure} options={[...structures.map(libStructure), AUTRE]} onChange={(v) => setF({ ...f, structure: v })} />
        {f.structure === AUTRE && <Champ label="Nom de la structure" value={f.autre} onChangeText={(v) => setF({ ...f, autre: v })} />}
        <Champ label="Date (AAAA-MM-JJ)" value={f.date} onChangeText={(v) => setF({ ...f, date: v })} />
        <Champ label="Qui vous a orientée ? (facultatif)" value={f.quiAOriente} onChangeText={(v) => setF({ ...f, quiAOriente: v })} />
      </Carte>
      <Carte>
        <TitreSection>Votre avis (facultatif)</TitreSection>
        <FormulaireEvaluation value={evaluation} onChange={setEvaluation} />
      </Carte>
      <Button mode="contained" buttonColor={colors.primary} disabled={!pret || envoyer.isPending} loading={envoyer.isPending} onPress={() => envoyer.mutate()}>
        Enregistrer et envoyer
      </Button>
    </SectionProtegee>
  );
}
