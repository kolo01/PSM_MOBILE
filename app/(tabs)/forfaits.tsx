import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ChevronLeft, CreditCard, Smartphone } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, RadioButton, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { usePatient } from "@/hooks/use-patient";
import { ApiError } from "@/lib/api-client";
import {
  abonnementsApi,
  referentielsApi,
  type Abonnement,
  type EtatPaiementForfait,
  type Forfait,
  type MoyenPaiement,
} from "@/lib/api/dossier";
import { fmtDate, fmtFcfa, LIBELLE_MOYEN_PAIEMENT } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";

/**
 * Achat et renouvellement des forfaits (Pack Essentiel, Pack Famille, Carte NFC). Renouveler un
 * forfait en cours le prolonge à partir de sa date de fin. Les prix viennent du paramétrage admin.
 */
export default function ForfaitsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: patient } = usePatient();
  const patientId = patient?.id ?? "";

  const { data: referentiels } = useQuery({ queryKey: ["referentiels"], queryFn: referentielsApi.get, staleTime: 5 * 60_000 });
  const { data: abonnements = [], refetch, isFetching } = useQuery({
    queryKey: ["abonnements", patientId],
    queryFn: () => abonnementsApi.list(patientId),
    enabled: !!patientId,
  });

  const [choisi, setChoisi] = useState<Forfait | null>(null);
  const [moyen, setMoyen] = useState<MoyenPaiement>("moov_money");
  const [numero, setNumero] = useState("");
  const [paiementId, setPaiementId] = useState<string | null>(null);
  const moyens: MoyenPaiement[] = referentiels?.moyensPaiement?.length ? referentiels.moyensPaiement : ["moov_money"];
  const numeroValide = /^(\+?225)?\s*0\d([\s.-]?\d{2}){4}$/.test(numero.trim());

  useEffect(() => {
    if (patient?.telephone && !numero) setNumero(patient.telephone);
  }, [patient?.telephone, numero]);

  const traiter = (etat: EtatPaiementForfait) => {
    if (etat.statut === "reussi") {
      setPaiementId(null);
      setChoisi(null);
      queryClient.invalidateQueries({ queryKey: ["abonnements", patientId] });
      Toast.show({
        type: "success",
        text1: `${etat.abonnement?.forfaitNom ?? "Forfait"} activé`,
        text2: etat.abonnement?.fin ? `Valable jusqu'au ${fmtDate(etat.abonnement.fin)}` : undefined,
      });
    } else if (etat.statut === "echoue") {
      setPaiementId(null);
      queryClient.invalidateQueries({ queryKey: ["abonnements", patientId] });
      Toast.show({ type: "error", text1: "Paiement non abouti", text2: etat.paiement.message ?? "Vous pouvez réessayer." });
    } else {
      setPaiementId(etat.paiement.id);
    }
  };

  const acheter = useMutation({
    mutationFn: () =>
      abonnementsApi.acheter(patientId, {
        forfait: choisi!.code,
        moyenPaiement: moyen,
        telephonePaiement: moyen === "moov_money" ? numero.trim() : undefined,
      }),
    onSuccess: traiter,
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec du paiement" }),
  });

  const { data: suivi } = useQuery({
    queryKey: ["paiement", paiementId],
    queryFn: () => abonnementsApi.etat(patientId, paiementId!),
    enabled: !!paiementId,
    refetchInterval: 3000,
  });
  useEffect(() => {
    if (suivi && paiementId && suivi.paiement.id === paiementId && suivi.statut !== "en_attente") traiter(suivi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suivi]);

  if (!patient) return null;

  const enCours = (code: string): Abonnement | undefined =>
    abonnements.find((a) => a.forfaitCode === code && a.statut === "actif" && a.enCours);
  const finPrevue = (code: string): string | null =>
    abonnements
      .filter((a) => a.forfaitCode === code && a.statut === "actif" && a.fin)
      .map((a) => a.fin!)
      .sort()
      .pop() ?? null;

  return (
    <Screen refreshing={isFetching} onRefresh={refetch}>
      <PressableScale style={styles.backRow} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>
      <View style={styles.titleRow}>
        <CreditCard size={22} color={colors.primary} />
        <Text style={styles.title}>Mes forfaits</Text>
      </View>
      <Text style={styles.subtitle}>Achetez ou renouvelez un forfait annuel. Renouveler prolonge le forfait à partir de sa date de fin.</Text>

      {(referentiels?.forfaits ?? []).map((f) => {
        const actif = enCours(f.code);
        const fin = finPrevue(f.code);
        const selection = choisi?.code === f.code;
        return (
          <View key={f.code} style={[styles.card, selection && styles.cardActive]}>
            <View style={styles.rowBetween}>
              <View style={styles.flex1}>
                <Text style={styles.cardTitle}>{f.nom}</Text>
                {f.description && <Text style={styles.meta}>{f.description}</Text>}
              </View>
              <View style={styles.prixBox}>
                <Text style={styles.prix}>{fmtFcfa(f.prixXof)}</Text>
                <Text style={styles.meta}>{f.dureeMois === 12 ? "par an" : `${f.dureeMois} mois`}</Text>
              </View>
            </View>
            {actif ? (
              <Badge variant="success" label={`Actif jusqu'au ${fmtDate(fin)}`} />
            ) : fin ? (
              <Badge variant="secondary" label={`Prévu jusqu'au ${fmtDate(fin)}`} />
            ) : null}
            {!selection && (
              <Button mode={actif ? "outlined" : "contained"} buttonColor={actif ? undefined : colors.primary} onPress={() => { setChoisi(f); setPaiementId(null); }}>
                {actif || fin ? "Renouveler" : "Acheter"}
              </Button>
            )}

            {selection &&
              (paiementId ? (
                <View style={styles.attente}>
                  <ActivityIndicator color={colors.primary} />
                  <Smartphone size={26} color={colors.primary} />
                  <Text style={styles.attenteTitre}>Validez le paiement sur votre téléphone</Text>
                  <Text style={[styles.meta, { textAlign: "center" }]}>
                    Une demande de {fmtFcfa(f.prixXof)} a été envoyée au {numero}. Composez votre code secret Moov Money pour l'accepter.
                  </Text>
                  <Button mode="text" onPress={() => setPaiementId(null)}>Changer de moyen de paiement</Button>
                </View>
              ) : (
                <View style={styles.form}>
                  <RadioButton.Group onValueChange={(v) => setMoyen(v as MoyenPaiement)} value={moyen}>
                    {moyens.map((m) => (
                      <PressableScale key={m} style={styles.radioRow} onPress={() => setMoyen(m)}>
                        <RadioButton value={m} color={colors.primary} />
                        <Text style={styles.flex1}>{LIBELLE_MOYEN_PAIEMENT[m]}</Text>
                      </PressableScale>
                    ))}
                  </RadioButton.Group>
                  {moyen === "moov_money" && (
                    <TextInput
                      mode="outlined"
                      label="Numéro Moov Money à débiter *"
                      value={numero}
                      onChangeText={setNumero}
                      keyboardType="phone-pad"
                      error={!!numero && !numeroValide}
                    />
                  )}
                  <View style={styles.actions}>
                    <Button onPress={() => setChoisi(null)} disabled={acheter.isPending}>Annuler</Button>
                    <Button
                      mode="contained"
                      buttonColor={colors.primary}
                      loading={acheter.isPending}
                      disabled={acheter.isPending || (moyen === "moov_money" && !numeroValide)}
                      onPress={() => acheter.mutate()}
                    >
                      Payer {fmtFcfa(f.prixXof)}
                    </Button>
                  </View>
                </View>
              ))}
          </View>
        );
      })}
      {!referentiels && <ActivityIndicator color={colors.primary} />}

      {abonnements.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Historique</Text>
          {abonnements.map((a) => (
            <View key={a.id} style={styles.rowBetween}>
              <Text style={styles.flex1}>{a.forfaitNom}</Text>
              <Text style={styles.meta}>
                {a.debut && a.fin ? `${fmtDate(a.debut)} → ${fmtDate(a.fin)}` : "Paiement en attente"}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -spacing.sm },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 20, fontWeight: "700" },
  subtitle: { fontSize: 13, color: colors.mutedForeground },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  cardActive: { borderColor: colors.primary },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  flex1: { flex: 1 },
  cardTitle: { fontWeight: "700", fontSize: 16 },
  meta: { fontSize: 12, color: colors.mutedForeground },
  prixBox: { alignItems: "flex-end" },
  prix: { fontSize: 17, fontWeight: "700" },
  form: { gap: spacing.sm },
  radioRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: 2 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm },
  attente: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  attenteTitre: { fontWeight: "700", fontSize: 15, textAlign: "center" },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase" },
});
