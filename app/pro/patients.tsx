import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { KeyRound, Siren, Users } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, Dialog, Portal, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Chargement, toastErreur, useProfilPro } from "@/components/pro/commun";
import { Badge } from "@/components/ui/badge";
import { Carte, Champ, EcranTitre, Vide, fmtDate } from "@/components/ui/kit";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { ApiError } from "@/lib/api-client";
import { estSoignant, MOTIF_ACCES, proPatientsApi, sansAcces, type PatientSansAcces } from "@/lib/api/pro";
import type { PatientProfile } from "@/lib/api/patients";
import { colors, spacing } from "@/theme";

/**
 * Patients dont le professionnel peut ouvrir le dossier (consentement, médecin traitant, rendez-vous,
 * orientation, urgence). Un patient hors liste se retrouve par son numéro PSM.
 */
export default function PatientsPro() {
  const router = useRouter();
  const { data: pro } = useProfilPro();
  const [q, setQ] = useState("");
  const [psm, setPsm] = useState("");
  const [trouve, setTrouve] = useState<PatientProfile | PatientSansAcces | null>(null);
  const [urgence, setUrgence] = useState(false);
  const [motif, setMotif] = useState("");
  const { data = [], isLoading, refetch, isRefetching } = useQuery({ queryKey: ["pro-mes-patients"], queryFn: proPatientsApi.mesPatients });
  const filtres = data.filter(({ patient: p }) => `${p.prenom} ${p.nom} ${p.psmId} ${p.idCmu ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const ouvrir = (id: string) => router.push({ pathname: "/pro/patient/[id]", params: { id } });

  const rechercher = useMutation({
    mutationFn: () => proPatientsApi.rechercherPsm(psm),
    onSuccess: setTrouve,
    onError: (e) => {
      setTrouve(null);
      Toast.show({ type: "error", text1: e instanceof ApiError && e.status === 404 ? "Aucun patient avec ce numéro PSM" : "Recherche impossible" });
    },
  });
  const ouvrirUrgence = useMutation({
    mutationFn: () => proPatientsApi.urgence(trouve!.id, motif.trim()),
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Accès d'urgence ouvert pour 24 h", text2: "Tracé et notifié au patient" });
      setUrgence(false);
      setMotif("");
      ouvrir(trouve!.id);
    },
    onError: (e) => toastErreur(e, "Échec de l'ouverture"),
  });

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre icon={Users} titre="Mes patients" sousTitre="Dossiers que vous pouvez ouvrir : consentement, médecin traitant, rendez-vous, orientation ou urgence." />

      <Carte>
        <View style={s.ligne}>
          <KeyRound size={16} color={colors.primary} />
          <Text style={{ fontWeight: "600" }}>Retrouver un patient par son numéro PSM</Text>
        </View>
        <Champ label="Numéro PSM" value={psm} onChangeText={(v) => setPsm(v.toUpperCase())} placeholder="PSM-XXXXXXXX" />
        <Button mode="contained" disabled={!psm.trim() || rechercher.isPending} loading={rechercher.isPending} onPress={() => rechercher.mutate()}>
          Rechercher
        </Button>
        {trouve && (
          <View style={s.trouve}>
            <Text style={{ fontWeight: "700" }}>
              {trouve.prenom} {trouve.nom}
            </Text>
            <Text style={s.petit}>
              {trouve.psmId} · né(e) le {fmtDate(trouve.dateNaissance)}
            </Text>
            {sansAcces(trouve) ? (
              <>
                <Text style={s.petit}>
                  Vous n&apos;avez pas accès à ce dossier. Demandez au patient de vous l&apos;accorder depuis « Mes accès »
                  {pro?.email ? ` (votre e-mail : ${pro.email})` : ""}, ou fixez-lui un rendez-vous.
                </Text>
                {estSoignant(pro) && (
                  <Button mode="outlined" textColor={colors.destructive} icon={() => <Siren size={16} color={colors.destructive} />} onPress={() => setUrgence(true)}>
                    Accès d&apos;urgence
                  </Button>
                )}
              </>
            ) : (
              <Button mode="outlined" onPress={() => ouvrir(trouve.id)}>
                Ouvrir le dossier
              </Button>
            )}
          </View>
        )}
      </Carte>

      <Champ label="Filtrer mes patients" value={q} onChangeText={setQ} />
      {isLoading && <Chargement texte="Chargement des patients…" />}
      {!isLoading && filtres.length === 0 && <Vide>Aucun patient accessible pour l&apos;instant.</Vide>}
      {filtres.map(({ patient: p, motifAcces }) => (
        <PressableScale key={p.id} onPress={() => ouvrir(p.id)}>
          <Carte>
            <View style={s.ligne}>
              <View style={s.avatar}>
                <Text style={s.initiales}>
                  {p.prenom?.[0]}
                  {p.nom?.[0]}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700" }}>
                  {p.prenom} {p.nom}
                </Text>
                <Text style={s.petit}>
                  {p.psmId}
                  {p.idCmu ? ` · ${p.idCmu}` : ""}
                </Text>
              </View>
            </View>
            <View style={s.badges}>
              {motifAcces && <Badge label={MOTIF_ACCES[motifAcces] ?? motifAcces} />}
              {p.allergies.filter(Boolean).map((a) => (
                <Badge key={a} label={a} variant="destructive" />
              ))}
              {p.pathologiesChroniques.filter(Boolean).map((a) => (
                <Badge key={a} label={a} variant="secondary" />
              ))}
            </View>
          </Carte>
        </PressableScale>
      ))}

      <Portal>
        <Dialog visible={urgence} onDismiss={() => !ouvrirUrgence.isPending && setUrgence(false)}>
          <Dialog.Title>Accès d&apos;urgence</Dialog.Title>
          <Dialog.Content style={{ gap: spacing.sm }}>
            <Text style={s.petit}>
              Uniquement si le patient ne peut pas donner son accord et que sa prise en charge l&apos;exige. L&apos;accès dure 24 h, il est
              inscrit au journal du patient et notifié au patient et aux administrateurs de PSM.
            </Text>
            <Champ label="Motif de l'urgence (10 caractères min.)" value={motif} onChangeText={setMotif} multiline />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setUrgence(false)} disabled={ouvrirUrgence.isPending}>
              Annuler
            </Button>
            <Button
              textColor={colors.destructive}
              disabled={motif.trim().length < 10 || ouvrirUrgence.isPending}
              loading={ouvrirUrgence.isPending}
              onPress={() => ouvrirUrgence.mutate()}
            >
              Ouvrir en urgence
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Screen>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  petit: { fontSize: 12, color: colors.mutedForeground },
  trouve: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: spacing.xs },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  initiales: { color: colors.primaryForeground, fontWeight: "700" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
