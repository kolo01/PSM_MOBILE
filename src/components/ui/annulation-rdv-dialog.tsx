import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import { useQuery } from "@tanstack/react-query";
import { useOtpActif } from "@/hooks/use-otp-actif";
import { rdvApi, type Rdv } from "@/lib/api/dossier";
import { fmtDateHeure, fmtFcfa } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";

interface AnnulationRdvDialogProps {
  patientId: string;
  rdv: Rdv | null;
  onDismiss: () => void;
  /** Motif saisi : la suite (confirmation, par code SMS si actif, puis annulation) revient à l'écran. */
  onContinuer: (motif: string) => void;
}

/**
 * Annulation par la patiente (décision du 11/11/2026) : motif obligatoire ; remboursement intégral
 * jusqu'au délai paramétré (24 h par défaut) avant le rendez-vous, rien ensuite. Le montant que la
 * patiente récupérerait est affiché avant de confirmer.
 */
export function AnnulationRdvDialog({ patientId, rdv, onDismiss, onContinuer }: AnnulationRdvDialogProps) {
  const [motif, setMotif] = useState("");
  useEffect(() => setMotif(""), [rdv?.id]);
  const otpActif = useOtpActif();

  const { data: apercu, isLoading } = useQuery({
    queryKey: ["rdv-annulation", rdv?.id],
    queryFn: () => rdvApi.apercuAnnulation(patientId, rdv!.id),
    enabled: !!rdv,
  });

  const motifValide = motif.trim().length >= 3;
  // Rendez-vous en établissement : l'avance n'est jamais rendue quand la patiente annule.
  const avance = apercu?.avanceNonRembourseeXof ?? 0;
  const fraisRemboursables = (apercu?.montantPayeXof ?? 0) - avance;

  return (
    <Portal>
      <Dialog visible={!!rdv} onDismiss={onDismiss}>
        <Dialog.Title>Annuler ce rendez-vous ?</Dialog.Title>
        <Dialog.Content style={styles.content}>
          {rdv && (
            <Text style={styles.meta}>
              {rdv.professionnel} · {fmtDateHeure(rdv.date)}
            </Text>
          )}
          {isLoading && <ActivityIndicator color={colors.primary} />}
          {apercu && avance > 0 && (
            <View style={[styles.box, styles.boxWarn]}>
              <Text style={styles.boxTitle}>Avance non remboursée</Text>
              <Text style={styles.meta}>
                L'avance de {fmtFcfa(avance)} payée à la réservation reste acquise à l'établissement quand vous annulez. Elle
                n'est rendue que si l'établissement annule.
              </Text>
            </View>
          )}
          {apercu && fraisRemboursables > 0 && (
            <View style={[styles.box, apercu.dansLeDelai ? styles.boxOk : styles.boxWarn]}>
              <Text style={styles.boxTitle}>
                {apercu.dansLeDelai
                  ? `Vous serez remboursée de ${fmtFcfa(apercu.montantRembourseXof)}`
                  : "Aucun remboursement"}
              </Text>
              <Text style={styles.meta}>
                {apercu.dansLeDelai
                  ? `Vous annulez plus de ${apercu.delaiHeures} h avant le rendez-vous : les frais payés (${fmtFcfa(fraisRemboursables)}) vous sont rendus sur votre compte de paiement.`
                  : `Vous annulez moins de ${apercu.delaiHeures} h avant le rendez-vous : les frais payés (${fmtFcfa(fraisRemboursables)}) ne sont pas remboursés.`}
              </Text>
            </View>
          )}
          <TextInput
            mode="outlined"
            label="Motif de l'annulation *"
            value={motif}
            onChangeText={(v) => setMotif(v.slice(0, 500))}
            placeholder="Empêchement, déplacement, mieux portante…"
            multiline
          />
          <Text style={styles.meta}>
            Le motif est transmis au professionnel.
            {otpActif !== false && " Un code SMS vous sera demandé pour confirmer."}
          </Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Garder le RDV</Button>
          <Button textColor={colors.destructive} disabled={!motifValide || isLoading} onPress={() => onContinuer(motif.trim())}>
            Continuer
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm },
  meta: { fontSize: 12, color: colors.mutedForeground },
  box: { borderRadius: radius.md, padding: spacing.md, gap: 4, borderWidth: 1 },
  boxOk: { borderColor: colors.success, backgroundColor: "rgba(30,158,90,0.06)" },
  boxWarn: { borderColor: colors.warning, backgroundColor: "rgba(217,119,6,0.06)" },
  boxTitle: { fontWeight: "700", fontSize: 14 },
});
