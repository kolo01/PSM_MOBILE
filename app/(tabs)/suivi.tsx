import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Activity, ChevronLeft, Heart, Plus } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Button, Text, TextInput } from "react-native-paper";
import Animated, { FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { usePatient } from "@/hooks/use-patient";
import { Protocol, VitalKey, protocolsApi, vitalsApi } from "@/lib/api/dossier";
import { fmtDate } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";
import { useHorsLigne } from "@/lib/reseau";
import { annoncerMiseEnAttente, envoyerOuGarder, estEnAttente } from "@/lib/saisies-hors-ligne";

type Tab = "constantes" | "protocoles";

/** « 13,5 » comme « 13.5 » : la virgule décimale est la norme en Côte d'Ivoire. */
const nombre = (v: string) => parseFloat(v.replace(",", "."));

export default function SuiviScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("constantes");

  return (
    <Screen>
      <PressableScale style={styles.backRow} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>

      <View style={styles.titleRow}>
        <Activity size={22} color={colors.primary} />
        <Text style={styles.title}>Mon suivi</Text>
      </View>
      <Text style={styles.subtitle}>Constantes vitales et protocoles prescrits par vos médecins.</Text>

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "constantes", label: "Mes constantes" },
          { value: "protocoles", label: "Protocoles" },
        ]}
      />

      {tab === "constantes" ? <ConstantesVitales /> : <Protocoles />}
    </Screen>
  );
}

function ConstantesVitales() {
  const { data: currentPatient } = usePatient();
  const patientId = currentPatient?.id ?? "";
  const queryClient = useQueryClient();
  const { data: catalog = [] } = useQuery({ queryKey: ["vitals-catalog"], queryFn: vitalsApi.catalog });
  const { data: readings = [] } = useQuery({
    queryKey: ["vitals", patientId],
    queryFn: () => vitalsApi.list(patientId),
    enabled: !!patientId,
  });
  const [openKey, setOpenKey] = useState<VitalKey | null>(null);
  const [val, setVal] = useState("");

  const lastFor = (k: VitalKey) =>
    [...readings].filter((r) => r.key === k).sort((a, b) => b.date.localeCompare(a.date))[0];

  const horsLigne = useHorsLigne();
  const addMutation = useMutation({
    mutationFn: (key: VitalKey) =>
      envoyerOuGarder(
        { type: "constante", pid: patientId, dto: { key, date: new Date().toISOString(), valeur: nombre(val) } },
        horsLigne,
      ),
    onSuccess: (r) => {
      // Accueil, « Mes constantes » et « Protocoles » lisent les mêmes relevés.
      queryClient.invalidateQueries({ queryKey: ["vitals", patientId] });
      queryClient.invalidateQueries({ queryKey: ["protocols", patientId] });
      if (estEnAttente(r)) annoncerMiseEnAttente();
      else Toast.show({ type: "success", text1: "Mesure enregistrée", text2: "Auto-mesurée" });
      setVal("");
      setOpenKey(null);
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de l'enregistrement" }),
  });

  return (
    <View style={styles.list}>
      {catalog.map((v) => {
        const last = lastFor(v.key);
        const canAdd = !v.proOnly && !v.computed;
        const open = openKey === v.key;
        return (
          <Animated.View key={v.key} style={styles.card} layout={LinearTransition.duration(200)}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.flex1}>
                <Text style={styles.cardTitle}>{v.label}</Text>
                <Text style={styles.cardMetaSmall}>LOINC {v.loinc}</Text>
              </View>
              {last ? (
                <View style={styles.valueBox}>
                  <Text style={styles.valueNum}>{last.valeur}</Text>
                  <Text style={styles.valueUnit}>{v.unite}</Text>
                  <Text style={styles.valueDate}>{fmtDate(last.date)}</Text>
                </View>
              ) : (
                <Text style={styles.cardMetaSmall}>Aucune mesure</Text>
              )}
            </View>

            {canAdd ? (
              open ? (
                <Animated.View style={styles.inlineForm} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
                  <TextInput
                    mode="outlined"
                    label={`Auto-mesure (${v.unite})`}
                    value={val}
                    onChangeText={setVal}
                    keyboardType="numeric"
                    placeholder={v.normMin != null ? `Ex: ${v.normMin}` : undefined}
                  />
                  <View style={styles.formActions}>
                    <Button mode="outlined" style={styles.flex1} onPress={() => { setOpenKey(null); setVal(""); }}>
                      Annuler
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={colors.primary}
                      style={styles.flex1}
                      loading={addMutation.isPending}
                      disabled={!val.trim() || isNaN(nombre(val)) || addMutation.isPending}
                      onPress={() => addMutation.mutate(v.key)}
                    >
                      Enregistrer
                    </Button>
                  </View>
                </Animated.View>
              ) : (
                <PressableScale style={styles.addRow} onPress={() => setOpenKey(v.key)}>
                  <Plus size={14} color={colors.primary} />
                  <Text style={styles.addRowText}>Ajouter une mesure</Text>
                </PressableScale>
              )
            ) : (
              <Text style={styles.cardMetaSmall}>Mesurée uniquement par un professionnel de santé.</Text>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

function Protocoles() {
  const { data: currentPatient } = usePatient();
  const patientId = currentPatient?.id ?? "";
  const queryClient = useQueryClient();
  const { data: protocols = [] } = useQuery({
    queryKey: ["protocols", patientId],
    queryFn: () => protocolsApi.list(patientId),
    enabled: !!patientId,
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [val, setVal] = useState("");

  const horsLigne = useHorsLigne();
  const addMutation = useMutation({
    mutationFn: (p: Protocol) =>
      envoyerOuGarder(
        {
          type: "mesure-protocole",
          pid: patientId,
          protocoleId: p.id,
          dto: { date: new Date().toISOString(), valeur: nombre(val), unite: p.unite },
        },
        horsLigne,
      ),
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["protocols", patientId] });
      queryClient.invalidateQueries({ queryKey: ["vitals", patientId] });
      if (estEnAttente(r)) annoncerMiseEnAttente();
      else Toast.show({ type: "success", text1: "Mesure enregistrée et signée" });
      setVal("");
      setOpenId(null);
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de l'enregistrement" }),
  });

  return (
    <View style={styles.list}>
      {protocols.map((p) => {
        // Mesures de la plus ancienne à la plus récente : la dernière est en fin de liste (A8).
        const mesures = p.mesures ?? [];
        const last = p.derniereMesure ?? mesures[mesures.length - 1];
        const inRange =
          !last || ((p.seuilMin == null || last.valeur >= p.seuilMin) && (p.seuilMax == null || last.valeur <= p.seuilMax));
        const open = openId === p.id;
        return (
          <Animated.View key={p.id} style={styles.card} layout={LinearTransition.duration(200)}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.flex1}>
                <Text style={styles.cardTitle}>{p.parametre}</Text>
                <Text style={styles.cardMetaSmall}>
                  {p.pathologie} · prescrit par {p.prescripteur} · {p.frequence}
                </Text>
                <Text style={styles.cardMetaSmall}>
                  Seuils : {p.seuilMin ?? "—"}-{p.seuilMax ?? "—"} {p.unite}
                  {p.duree ? ` · ${p.duree}` : ""}
                </Text>
                {p.instructions && <Text style={styles.instructions}>{p.instructions}</Text>}
              </View>
              {last && (
                <View style={[styles.valueBox, inRange ? styles.valueBoxOk : styles.valueBoxAlert]}>
                  <Text style={[styles.valueNum, !inRange && styles.valueNumAlert]}>{last.valeur}</Text>
                  <Text style={styles.valueUnit}>{p.unite}</Text>
                  <Text style={styles.valueDate}>{fmtDate(last.date)}</Text>
                </View>
              )}
            </View>

            {open ? (
              <Animated.View style={styles.inlineForm} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
                <TextInput
                  mode="outlined"
                  label={`Nouvelle mesure (${p.unite})`}
                  value={val}
                  onChangeText={setVal}
                  keyboardType="numeric"
                />
                <View style={styles.formActions}>
                  <Button mode="outlined" style={styles.flex1} onPress={() => { setOpenId(null); setVal(""); }}>
                    Annuler
                  </Button>
                  <Button
                    mode="contained"
                    buttonColor={colors.primary}
                    style={styles.flex1}
                    loading={addMutation.isPending}
                    disabled={!val.trim() || isNaN(nombre(val)) || addMutation.isPending}
                    onPress={() => addMutation.mutate(p)}
                  >
                    Enregistrer
                  </Button>
                </View>
              </Animated.View>
            ) : (
              <PressableScale style={styles.addRow} onPress={() => setOpenId(p.id)}>
                <Plus size={14} color={colors.primary} />
                <Text style={styles.addRowText}>Ajouter une mesure</Text>
              </PressableScale>
            )}
          </Animated.View>
        );
      })}
      {protocols.length === 0 && <Text style={styles.emptyText}>Aucun protocole de suivi prescrit.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -spacing.sm },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 20, fontWeight: "700" },
  subtitle: { fontSize: 13, color: colors.mutedForeground },
  list: { gap: spacing.md, marginTop: spacing.md },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  flex1: { flex: 1 },
  cardTitle: { fontWeight: "600", fontSize: 15 },
  cardMetaSmall: { fontSize: 12, color: colors.mutedForeground },
  instructions: {
    fontSize: 12,
    marginTop: spacing.xs,
    backgroundColor: colors.muted,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  valueBox: { alignItems: "flex-end", backgroundColor: colors.muted, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  valueBoxOk: { backgroundColor: "#E4F7EC" },
  valueBoxAlert: { backgroundColor: "#FBEAEA" },
  valueNum: { fontSize: 20, fontWeight: "700" },
  valueNumAlert: { color: colors.destructive },
  valueUnit: { fontSize: 10, color: colors.mutedForeground, textTransform: "uppercase" },
  valueDate: { fontSize: 10, color: colors.mutedForeground },
  addRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  addRowText: { color: colors.primary, fontSize: 13, fontWeight: "600" },
  inlineForm: { gap: spacing.sm },
  formActions: { flexDirection: "row", gap: spacing.sm },
  emptyText: { fontSize: 13, color: colors.mutedForeground },
});
