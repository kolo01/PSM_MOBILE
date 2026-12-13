import { useEffect, useState, type ReactNode } from "react";
import { envoyerAttente } from "@/lib/file-attente";
import { useHorsLigne } from "@/lib/reseau";
import { Linking, Modal, Pressable, StyleSheet, View } from "react-native";
import { Button, Text, TextInput } from "react-native-paper";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartHandshake, Lock, LogOut, Phone, PhoneCall } from "lucide-react-native";
import Toast from "react-native-toast-message";
import { Screen } from "@/components/ui/screen";
import { Carte, EcranTitre } from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import { accompagnementApi, oublierJeton, useSectionOuverte } from "@/lib/api/vbg";
import { useSelfPatient } from "@/hooks/use-patient";
import { colors, radius, spacing } from "@/theme";

// Textes volontairement neutres côté survivante : jamais « VBG » ni « violence » à l'écran.

export function useAccompagnement() {
  const { data: self } = useSelfPatient();
  const pid = self?.id ?? "";
  const etat = useQuery({ queryKey: ["accompagnement", pid], queryFn: () => accompagnementApi.etat(pid), enabled: !!pid, staleTime: 60_000 });
  return { pid, self, etat };
}

/** Sortie rapide : referme la section, oublie les données en mémoire et affiche la calculatrice. */
export function SortieRapide() {
  const router = useRouter();
  const qc = useQueryClient();
  const { etat } = useAccompagnement();
  const ecran = etat.data?.camouflage && etat.data.camouflage !== "aucun" ? etat.data.camouflage : "calculatrice";
  return (
    <Button
      compact
      mode="outlined"
      icon={() => <LogOut size={14} color={colors.primary} />}
      onPress={() => {
        oublierJeton();
        qc.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("accompagnement") });
        router.replace(`/${ecran}` as never);
      }}
    >
      Sortie rapide
    </Button>
  );
}

/** « J'ai besoin d'aide » : appels directs (fonctionnent sans données mobiles), et « Être rappelé(e) ». Aucune position transmise. */
export function AideModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { pid, etat } = useAccompagnement();
  const rappel = useMutation({
    mutationFn: () => accompagnementApi.rappel(pid),
    onSuccess: (r) => Toast.show({ type: "success", text1: "Demande transmise", text2: r.structure }),
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Demande non transmise. Appelez le 1308." }),
  });
  const appel = (numero: string) => Linking.openURL(`tel:${numero}`);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.fond} onPress={onClose}>
        <Pressable style={styles.feuille}>
          <Text style={styles.titre}>J&apos;ai besoin d&apos;aide</Text>
          <Text style={styles.detail}>Appel gratuit et direct. Votre position n&apos;est jamais transmise.</Text>
          {[
            { numero: "1308", libelle: "Ligne d'écoute, gratuite, 24 h/24" },
            { numero: "143", libelle: "Écoute et santé mentale" },
          ].map((n) => (
            <Pressable key={n.numero} style={styles.numero} onPress={() => appel(n.numero)} accessibilityRole="button">
              <Phone size={20} color={colors.primary} />
              <View>
                <Text style={{ fontSize: 20, fontWeight: "700" }}>{n.numero}</Text>
                <Text style={styles.detail}>{n.libelle}</Text>
              </View>
            </Pressable>
          ))}
          {etat.data?.actif && (
            <Button mode="contained-tonal" loading={rappel.isPending} icon={() => <PhoneCall size={16} color={colors.primary} />} onPress={() => rappel.mutate()}>
              Être rappelé(e) par la structure qui me suit
            </Button>
          )}
          <Button onPress={onClose}>Fermer</Button>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function BoutonAide() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Button mode="contained" buttonColor={colors.destructive} icon={() => <Phone size={16} color="#fff" />} onPress={() => setOuvert(true)}>
        J&apos;ai besoin d&apos;aide
      </Button>
      <AideModal visible={ouvert} onClose={() => setOuvert(false)} />
    </>
  );
}

function ChampCode({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      mode="outlined"
      label={label}
      value={value}
      onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={6}
      style={{ textAlign: "center", letterSpacing: 8 }}
    />
  );
}

function Activation({ pid }: { pid: string }) {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [code2, setCode2] = useState("");
  const activer = useMutation({
    mutationFn: () => accompagnementApi.activer(pid, code),
    onSuccess: (e) => {
      qc.setQueryData(["accompagnement", pid], e);
      Toast.show({ type: "success", text1: "Votre espace est prêt" });
    },
    onError: (e) => Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Activation impossible" }),
  });
  return (
    <Carte>
      <HeartHandshake size={28} color={colors.primary} />
      <Text style={styles.detail}>
        Un espace confidentiel pour suivre votre parcours d&apos;accompagnement, garder vos documents en sécurité et évaluer les services reçus.
        Il s&apos;ouvre avec un code personnel, différent de votre code de connexion.
      </Text>
      <ChampCode label="Choisissez un code (4 à 6 chiffres)" value={code} onChange={setCode} />
      <ChampCode label="Confirmez le code" value={code2} onChange={setCode2} />
      <Button mode="contained" buttonColor={colors.primary} disabled={!/^\d{4,6}$/.test(code) || code !== code2 || activer.isPending} loading={activer.isPending} onPress={() => activer.mutate()}>
        Activer mon espace
      </Button>
    </Carte>
  );
}

/** Essais du code avant le retour à l'accueil, sans message (l'API bloque aussi la section 15 min). */
const ESSAIS_CODE = 3;

function Verrou({ pid }: { pid: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [erreurs, setErreurs] = useState(0);
  const ouvrir = useMutation({
    mutationFn: () => accompagnementApi.deverrouiller(pid, code),
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("accompagnement-") }),
    onError: (e) => {
      setCode("");
      const statut = e instanceof ApiError ? e.status : 0;
      if (statut === 403 || statut === 429) {
        // Code faux : jamais annoncé. Au 3e essai (ou section bloquée), retour discret à l'accueil.
        const n = erreurs + 1;
        setErreurs(n);
        if (statut === 429 || n >= ESSAIS_CODE) router.replace("/(tabs)/dashboard" as never);
        return;
      }
      Toast.show({ type: "error", text1: "Connexion impossible. Réessayez." });
    },
  });
  return (
    <Carte>
      <Lock size={28} color={colors.primary} />
      <Text style={styles.detail}>Saisissez votre code personnel pour ouvrir cet espace.</Text>
      <ChampCode label="Code" value={code} onChange={setCode} />
      <Button mode="contained" buttonColor={colors.primary} disabled={code.length < 4 || ouvrir.isPending} loading={ouvrir.isPending} onPress={() => ouvrir.mutate()}>
        Ouvrir
      </Button>
    </Carte>
  );
}

/** Enveloppe de chaque écran de « Mon accompagnement » : activation, code, puis contenu ; aide et sortie rapide toujours visibles. */
export function SectionProtegee({ titre, sousTitre, children, refreshing, onRefresh }: {
  titre: string;
  sousTitre?: string;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const { pid, self, etat } = useAccompagnement();
  const ouverte = useSectionOuverte();
  const horsLigne = useHorsLigne();
  const qc = useQueryClient();
  // Retour du réseau, section ouverte : envoi des déclarations saisies hors ligne.
  useEffect(() => {
    if (!pid || !ouverte || horsLigne) return;
    envoyerAttente(pid).then((n) => {
      if (n > 0) {
        Toast.show({ type: "success", text1: `${n} déclaration(s) envoyée(s)` });
        qc.invalidateQueries({ queryKey: ["accompagnement-parcours", pid] });
      }
    });
  }, [pid, ouverte, horsLigne, qc]);
  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <EcranTitre icon={HeartHandshake} titre={titre} sousTitre={sousTitre} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <BoutonAide />
        <SortieRapide />
      </View>
      {self?.tuteurPatientId ? (
        <Text style={styles.detail}>Cet espace n&apos;est disponible que sur votre propre carnet.</Text>
      ) : !pid || etat.isLoading ? null : !etat.data?.actif ? (
        <Activation pid={pid} />
      ) : !ouverte ? (
        <Verrou pid={pid} />
      ) : (
        children
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  feuille: { backgroundColor: colors.background, padding: spacing.lg, gap: spacing.md, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  titre: { fontSize: 20, fontWeight: "700" },
  detail: { fontSize: 13, color: colors.mutedForeground },
  numero: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md },
});
