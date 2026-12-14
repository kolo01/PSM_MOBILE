import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { CalendarDays } from "lucide-react-native";
import { Alert, StyleSheet, View } from "react-native";
import { Button, Menu, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Chargement, PastilleStatut, Puces, toastErreur } from "@/components/pro/commun";
import { Carte, Champ, EcranTitre, TitreSection, Vide } from "@/components/ui/kit";
import { Screen } from "@/components/ui/screen";
import {
  heureDe,
  heureValide,
  jourIso,
  libelleJour,
  prochainsJours,
  proPatientsApi,
  proRdvApi,
  STATUTS_RDV,
  TYPES_RDV,
  type ProRdv,
  type ProRdvStatut,
  type ProRdvType,
} from "@/lib/api/pro";
import { colors, spacing } from "@/theme";

const JOURS = prochainsJours(14);

export default function RdvPro() {
  const [jour, setJour] = useState(jourIso(JOURS[0]));
  const [creation, setCreation] = useState(false);
  const { data = [], isLoading, refetch, isRefetching } = useQuery({ queryKey: ["pro-rdv", jour], queryFn: () => proRdvApi.list(jour) });
  const liste = [...data].sort((a, b) => a.date.localeCompare(b.date));

  if (creation) return <NouveauRdv onFin={() => setCreation(false)} />;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={CalendarDays} titre="Mes rendez-vous" sousTitre="Agenda du jour, statuts et rendez-vous pris en ligne ou dans vos établissements." />
      <Button mode="contained" onPress={() => setCreation(true)}>
        Nouveau rendez-vous
      </Button>
      <Puces
        options={JOURS.map(jourIso)}
        valeur={jour}
        onChange={setJour}
        libelle={(j) => (j === jourIso(JOURS[0]) ? "Aujourd'hui" : j === jourIso(JOURS[1]) ? "Demain" : libelleJour(new Date(`${j}T12:00:00`)))}
      />
      {isLoading && <Chargement texte="Chargement des rendez-vous…" />}
      {!isLoading && liste.length === 0 && <Vide>Aucun rendez-vous ce jour-là.</Vide>}
      {liste.map((r) => (
        <CarteRdv key={r.id} r={r} />
      ))}
    </Screen>
  );
}

function CarteRdv({ r }: { r: ProRdv }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const statut = useMutation({
    mutationFn: (v: ProRdvStatut) => proRdvApi.statut(r.id, v),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["pro-rdv"] });
      Toast.show({ type: "success", text1: `Statut : ${v}` });
    },
    onError: (e) => toastErreur(e, "Échec de la mise à jour"),
  });
  const termine = r.statut === "Annulé" || r.statut === "Effectué" || r.statut === "Absent";

  const annuler = () =>
    Alert.alert("Annuler ce rendez-vous ?", `${r.patientNom} · ${heureDe(r.date)}. Le créneau est libéré et un paiement en ligne est remboursé.`, [
      { text: "Non", style: "cancel" },
      { text: "Annuler le RDV", style: "destructive", onPress: () => statut.mutate("Annulé") },
    ]);

  return (
    <Carte>
      <View style={s.ligne}>
        <View style={s.heureBloc}>
          <Text style={s.heure}>{heureDe(r.date)}</Text>
          <Text style={s.petit}>{r.dureeMin} min</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontWeight: "700" }}>{r.patientNom}</Text>
          {!!r.motif && <Text style={s.petit}>{r.motif}</Text>}
          <Text style={s.petit}>
            {r.type} · {r.lieu ?? "Exercice libéral"}
            {r.montantXof != null ? ` · ${r.montantXof} FCFA` : ""}
            {r.origine === "en_ligne" ? ` · en ligne${r.statutPaiement === "paye" ? " (payé)" : ""}` : ""}
          </Text>
          {r.numero ? <Text style={s.petit}>N° {r.numero}</Text> : null}
        </View>
      </View>
      <PastilleStatut statut={r.statut} />
      <View style={s.actions}>
        <Menu
          visible={menu}
          onDismiss={() => setMenu(false)}
          anchor={
            <Button mode="outlined" compact onPress={() => setMenu(true)} disabled={statut.isPending} loading={statut.isPending}>
              Statut
            </Button>
          }
        >
          {STATUTS_RDV.filter((v) => v !== "Annulé").map((v) => (
            <Menu.Item
              key={v}
              title={v}
              disabled={v === r.statut}
              onPress={() => {
                setMenu(false);
                statut.mutate(v);
              }}
            />
          ))}
        </Menu>
        <Button compact onPress={() => router.push({ pathname: "/pro/patient/[id]", params: { id: r.patientId } })}>
          Dossier
        </Button>
        {!termine && (
          <Button compact textColor={colors.destructive} onPress={annuler}>
            Annuler
          </Button>
        )}
      </View>
    </Carte>
  );
}

const DUREES = [15, 20, 30, 45, 60] as const;

function NouveauRdv({ onFin }: { onFin: () => void }) {
  const qc = useQueryClient();
  const { data: patients = [], isLoading } = useQuery({ queryKey: ["pro-mes-patients"], queryFn: proPatientsApi.mesPatients });
  const [filtre, setFiltre] = useState("");
  const [patientId, setPatientId] = useState<string | null>(null);
  const [jour, setJour] = useState(jourIso(JOURS[0]));
  const [heure, setHeure] = useState("09:00");
  const [duree, setDuree] = useState<number>(30);
  const [type, setType] = useState<ProRdvType>("Présentiel");
  const [motif, setMotif] = useState("");

  const choisi = patients.find((p) => p.patient.id === patientId)?.patient;
  const proposes = useMemo(
    () =>
      patients
        .filter(({ patient: p }) => `${p.prenom} ${p.nom} ${p.psmId}`.toLowerCase().includes(filtre.toLowerCase()))
        .slice(0, 8),
    [patients, filtre],
  );

  const creer = useMutation({
    mutationFn: () => proRdvApi.create({ patientId: patientId!, date: `${jour}T${heure}`, dureeMin: duree, motif: motif.trim(), type }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pro-rdv"] });
      Toast.show({ type: "success", text1: "Rendez-vous créé — SMS envoyé au patient" });
      onFin();
    },
    onError: (e) => toastErreur(e, "Échec de la création du rendez-vous"),
  });
  const pret = !!patientId && heureValide(heure) && motif.trim().length > 0;

  return (
    <Screen>
      <Button mode="text" onPress={onFin} style={{ alignSelf: "flex-start" }}>
        ← Mes rendez-vous
      </Button>
      <Text style={s.titre}>Nouveau rendez-vous</Text>

      <TitreSection>Patient</TitreSection>
      {choisi ? (
        <Carte>
          <Text style={{ fontWeight: "700" }}>
            {choisi.prenom} {choisi.nom}
          </Text>
          <Text style={s.petit}>{choisi.psmId}</Text>
          <Button compact onPress={() => setPatientId(null)} style={{ alignSelf: "flex-start" }}>
            Changer
          </Button>
        </Carte>
      ) : (
        <>
          <Champ label="Rechercher parmi mes patients" value={filtre} onChangeText={setFiltre} />
          {isLoading && <Chargement />}
          {!isLoading && patients.length === 0 && <Vide>Aucun patient accessible : le patient doit d&apos;abord vous donner accès à son dossier.</Vide>}
          {proposes.map(({ patient: p }) => (
            <Button key={p.id} mode="outlined" onPress={() => setPatientId(p.id)} contentStyle={{ justifyContent: "flex-start" }}>
              {p.prenom} {p.nom} · {p.psmId}
            </Button>
          ))}
        </>
      )}

      <TitreSection>Date et heure</TitreSection>
      <Puces options={JOURS.map(jourIso)} valeur={jour} onChange={setJour} libelle={(j) => libelleJour(new Date(`${j}T12:00:00`))} />
      <Champ label="Heure (HH:MM)" value={heure} onChangeText={setHeure} keyboardType="numeric" maxLength={5} placeholder="09:30" />
      {!heureValide(heure) && <Text style={s.erreur}>Heure attendue au format HH:MM, par exemple 09:30.</Text>}
      <Text style={s.label}>Durée</Text>
      <Puces options={DUREES} valeur={duree as (typeof DUREES)[number]} onChange={setDuree} libelle={(d) => `${d} min`} />
      <Text style={s.label}>Type</Text>
      <Puces options={TYPES_RDV} valeur={type} onChange={setType} />
      <Champ label="Motif" value={motif} onChangeText={setMotif} placeholder="Suivi HTA, contrôle…" />
      <Text style={s.petit}>Le patient reçoit un SMS de confirmation puis des rappels automatiques.</Text>
      <Button mode="contained" disabled={!pret || creer.isPending} loading={creer.isPending} onPress={() => creer.mutate()}>
        Créer le rendez-vous
      </Button>
    </Screen>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  heureBloc: { alignItems: "center", minWidth: 56 },
  heure: { fontSize: 20, fontWeight: "800", color: colors.foreground },
  petit: { fontSize: 12, color: colors.mutedForeground },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, alignItems: "center" },
  titre: { fontSize: 20, fontWeight: "700" },
  label: { fontSize: 12, fontWeight: "600", color: colors.foreground },
  erreur: { fontSize: 12, color: colors.destructive },
});
