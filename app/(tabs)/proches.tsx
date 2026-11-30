import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, Checkbox, Text } from "react-native-paper";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { Screen } from "@/components/ui/screen";
import { Select } from "@/components/ui/select";
import { Carte, Champ, EcranTitre, Ligne, Vide } from "@/components/ui/kit";
import { ApiError } from "@/lib/api-client";
import { LIENS_PROCHE, prochesApi, type Proche } from "@/lib/api/carnet";
import { setActivePatientId, useActivePatientId } from "@/lib/active-patient";
import { useSelfPatient } from "@/hooks/use-patient";
import { colors, spacing } from "@/theme";

const age = (d: string) =>
  Math.floor((Date.now() - new Date(d).getTime()) / (365.25 * 86_400_000));

/** Carnets des enfants et personnes à charge, gérés depuis le compte du tuteur. */
export default function ProchesScreen() {
  const qc = useQueryClient();
  const { data: self } = useSelfPatient();
  const actif = useActivePatientId();
  const {
    data: proches = [],
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["proches", self?.id],
    queryFn: () => prochesApi.list(self!.id),
    enabled: !!self?.id,
  });
  const [form, setForm] = useState<null | {
    prenom: string;
    nom: string;
    dateNaissance: string;
    sexe: string;
    lien: string;
  }>(null);
  const [representant, setRepresentant] = useState(false);
  const [transfert, setTransfert] = useState<Proche | null>(null);
  const [acces, setAcces] = useState({ telephone: "+225 ", pin: "", pin2: "" });
  const creer = useMutation({
    mutationFn: () =>
      prochesApi.create(self!.id, {
        ...form!,
        sexe: form!.sexe === "Masculin" ? "M" : "F",
        consentementRepresentant: representant,
      }),
    onSuccess: (p) => {
      Toast.show({ type: "success", text1: `Carnet de ${p.prenom} créé` });
      setForm(null);
      setRepresentant(false);
      qc.invalidateQueries({ queryKey: ["proches", self?.id] });
    },
    onError: (e) =>
      Toast.show({
        type: "error",
        text1: e instanceof ApiError ? e.message : "Échec de la création",
      }),
  });
  const transferer = useMutation({
    mutationFn: () =>
      prochesApi.autonomie(self!.id, transfert!.id, {
        telephone: acces.telephone,
        pin: acces.pin,
      }),
    onSuccess: () => {
      Toast.show({
        type: "success",
        text1: `Carnet transféré à ${transfert?.prenom}`,
      });
      setTransfert(null);
      setAcces({ telephone: "+225 ", pin: "", pin2: "" });
      setActivePatientId(null);
      qc.invalidateQueries({ queryKey: ["proches", self?.id] });
      qc.invalidateQueries({ queryKey: ["patients"] });
    },
    onError: (e) =>
      Toast.show({
        type: "error",
        text1: e instanceof ApiError ? e.message : "Échec du transfert",
      }),
  });
  if (!self) return null;
  const basculer = (id: string | null, nom: string) => {
    setActivePatientId(id);
    qc.invalidateQueries({ queryKey: ["patients"] });
    Toast.show({ type: "success", text1: `Carnet affiché : ${nom}` });
  };
  const surMoi = !actif || actif === self.id;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <EcranTitre
        icon={Users}
        titre="Mes proches"
        sousTitre="Gérez le carnet de vos enfants ou des personnes à votre charge. Leurs notifications vous sont adressées."
      />
      <Carte>
        <Ligne titre={`${self.prenom} ${self.nom}`} detail="Mon carnet" />
        {surMoi ? (
          <Badge variant="success" label="Affiché" />
        ) : (
          <Button mode="outlined" onPress={() => basculer(null, "mon carnet")}>
            Afficher mon carnet
          </Button>
        )}
      </Carte>
      {proches.length === 0 && <Vide>Aucun proche rattaché.</Vide>}
      {proches.map((p) => (
        <Carte key={p.id}>
          <Ligne
            titre={`${p.prenom} ${p.nom}`}
            detail={`${p.lienTuteur ?? "Proche"} · ${age(p.dateNaissance)} ans · ${p.psmId}`}
          />
          {actif === p.id ? (
            <Badge variant="success" label="Affiché" />
          ) : (
            <Button
              mode="outlined"
              onPress={() => basculer(p.id, `${p.prenom}`)}
            >
              Ouvrir son carnet
            </Button>
          )}
          {age(p.dateNaissance) >= 18 && transfert?.id !== p.id && (
            <Button onPress={() => setTransfert(p)}>
              Lui transférer son carnet
            </Button>
          )}
          {transfert?.id === p.id && (
            <View style={{ gap: spacing.sm }}>
              <Text style={styles.aide}>
                {p.prenom} est majeur(e) : son carnet lui devient personnel,
                avec son propre numéro et son propre PIN. L&apos;acceptation des
                conditions lui sera demandée et vous n&apos;y aurez plus accès.
              </Text>
              <Champ
                label="Son numéro de téléphone *"
                keyboardType="phone-pad"
                value={acces.telephone}
                onChangeText={(v) => setAcces({ ...acces, telephone: v })}
              />
              <Champ
                label="Son code PIN (6 chiffres) *"
                keyboardType="numeric"
                secureTextEntry
                maxLength={6}
                value={acces.pin}
                onChangeText={(v) =>
                  setAcces({ ...acces, pin: v.replace(/[^0-9]/g, "") })
                }
              />
              <Champ
                label="Confirmer le PIN *"
                keyboardType="numeric"
                secureTextEntry
                maxLength={6}
                value={acces.pin2}
                onChangeText={(v) =>
                  setAcces({ ...acces, pin2: v.replace(/[^0-9]/g, "") })
                }
              />
              <View style={styles.actions}>
                <Button
                  onPress={() => setTransfert(null)}
                  disabled={transferer.isPending}
                >
                  Annuler
                </Button>
                <Button
                  mode="contained"
                  loading={transferer.isPending}
                  disabled={
                    !/^\d{6}$/.test(acces.pin) ||
                    acces.pin !== acces.pin2 ||
                    transferer.isPending
                  }
                  onPress={() => transferer.mutate()}
                >
                  Transférer
                </Button>
              </View>
            </View>
          )}
        </Carte>
      ))}
      {form ? (
        <Carte>
          <Text style={{ fontWeight: "700" }}>Nouveau proche</Text>
          <Champ
            label="Prénom *"
            value={form.prenom}
            onChangeText={(v) => setForm({ ...form, prenom: v })}
          />
          <Champ
            label="Nom *"
            value={form.nom}
            onChangeText={(v) => setForm({ ...form, nom: v })}
          />
          <Champ
            label="Date de naissance (AAAA-MM-JJ) *"
            value={form.dateNaissance}
            onChangeText={(v) => setForm({ ...form, dateNaissance: v })}
          />
          <Select
            label="Sexe"
            value={form.sexe}
            options={["Féminin", "Masculin"]}
            onChange={(v) => setForm({ ...form, sexe: v })}
          />
          <Select
            label="Lien"
            value={form.lien}
            options={LIENS_PROCHE}
            onChange={(v) => setForm({ ...form, lien: v })}
          />
          <View style={styles.caseRow}>
            <Checkbox.Android
              status={representant ? "checked" : "unchecked"}
              onPress={() => setRepresentant(!representant)}
              color={colors.primary}
            />
            <Text
              style={styles.caseTexte}
              onPress={() => setRepresentant(!representant)}
            >
              Je certifie être son représentant légal (parent, tuteur) et je
              consens, pour son compte, au traitement de ses données de santé
              selon les conditions d&apos;utilisation et la politique de
              confidentialité.
            </Text>
          </View>
          <View style={styles.actions}>
            <Button onPress={() => setForm(null)}>Annuler</Button>
            <Button
              mode="contained"
              loading={creer.isPending}
              disabled={
                !form.prenom ||
                !form.nom ||
                !form.dateNaissance ||
                !representant
              }
              onPress={() => creer.mutate()}
            >
              Créer
            </Button>
          </View>
        </Carte>
      ) : (
        <Button
          mode="contained"
          onPress={() =>
            setForm({
              prenom: "",
              nom: "",
              dateNaissance: "",
              sexe: "Féminin",
              lien: "Enfant",
            })
          }
        >
          Ajouter un proche
        </Button>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  caseRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xs },
  caseTexte: { flex: 1, fontSize: 13, paddingTop: 8 },
  aide: { fontSize: 12, color: colors.mutedForeground },
});
