import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, IdCard, KeyRound, Phone, Plus, Share2, ShieldAlert, Users } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Button, Text, TextInput } from "react-native-paper";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import Toast from "react-native-toast-message";
import { Badge } from "@/components/ui/badge";
import { ChangePinDialog } from "@/components/ui/change-pin-dialog";
import { OtpConfirmDialog } from "@/components/ui/otp-confirm-dialog";
import { Screen } from "@/components/ui/screen";
import { Select } from "@/components/ui/select";
import { useOtpActif } from "@/hooks/use-otp-actif";
import { usePatient } from "@/hooks/use-patient";
import { VILLES_CI } from "@/lib/api/annuaire";
import {
  ContactUrgence,
  CreateContactUrgencePayload,
  CreateFamilyMemberPayload,
  FamilyMember,
  FamilyRelation,
  FamilyRole,
  emergencyContactsApi,
  familyApi,
} from "@/lib/api/dossier";
import { PatientProfile, updatePatient, updatePatientTelephone } from "@/lib/api/patients";
import { colors, radius, spacing } from "@/theme";

const GROUPES_SANGUINS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
const SEXES = ["Masculin", "Féminin"] as const;
const RELATIONS: FamilyRelation[] = ["Enfant", "Parent", "Conjoint"];
const ROLE_LABELS: Record<FamilyRole, string> = { tuteur: "Tuteur", aidant: "Aidant", urgence: "Urgence" };
const ROLE_OPTIONS = Object.values(ROLE_LABELS);
const LIENS = ["Époux/Épouse", "Parent", "Enfant", "Frère/Sœur", "Ami(e)", "Collègue", "Médecin traitant", "Autre"];
const VISIBILITE_LABELS: Record<ContactUrgence["visibilite"], string> = {
  tous_soignants: "Tous les soignants",
  urgence_uniquement: "Urgence uniquement",
};
const VISIBILITE_OPTIONS = Object.values(VISIBILITE_LABELS);

function toTags(text: string): string[] {
  return text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export default function ProfilScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: currentPatient } = usePatient();
  const otpActif = useOtpActif();

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [sexe, setSexe] = useState<"M" | "F">("M");
  const [idCmu, setIdCmu] = useState("");
  const [region, setRegion] = useState("");
  const [groupeSanguin, setGroupeSanguin] = useState("");
  const [allergies, setAllergies] = useState("");
  const [pathologies, setPathologies] = useState("");

  const [newTelephone, setNewTelephone] = useState("");
  const [pendingTelephone, setPendingTelephone] = useState("");
  const [phoneDialogOpen, setPhoneDialogOpen] = useState(false);
  const [pinDialogOpen, setPinDialogOpen] = useState(false);

  useEffect(() => {
    if (!currentPatient) return;
    setNom(currentPatient.nom);
    setPrenom(currentPatient.prenom);
    setDateNaissance(currentPatient.dateNaissance);
    setSexe(currentPatient.sexe);
    setIdCmu(currentPatient.idCmu ?? "");
    setRegion(currentPatient.region ?? "");
    setGroupeSanguin(currentPatient.groupeSanguin ?? "");
    setAllergies(currentPatient.allergies.join(", "));
    setPathologies(currentPatient.pathologiesChroniques.join(", "));
  }, [currentPatient]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updatePatient(currentPatient!.id, {
        nom,
        prenom,
        dateNaissance,
        sexe,
        idCmu: idCmu || undefined,
        region: region || undefined,
        groupeSanguin: groupeSanguin || undefined,
        allergies: toTags(allergies),
        pathologiesChroniques: toTags(pathologies),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["patients", "me"], updated);
      Toast.show({ type: "success", text1: "Profil mis à jour" });
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de la mise à jour" }),
  });

  if (!currentPatient) return null;

  const canSave = !!nom.trim() && !!prenom.trim() && !!dateNaissance.trim();

  return (
    <Screen>
      <PressableScale style={styles.backRow} onPress={() => router.back()}>
        <ChevronLeft size={16} color={colors.mutedForeground} />
        <Text style={styles.backText}>Retour</Text>
      </PressableScale>

      <View style={styles.titleRow}>
        <IdCard size={22} color={colors.primary} />
        <Text style={styles.title}>Mon profil</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Identité</Text>
        <View style={styles.readRow}>
          <Text style={styles.readLabel}>N° PSM</Text>
          <Text style={styles.readValueMono}>{currentPatient.psmId}</Text>
        </View>
        <TextInput mode="outlined" label="Nom" value={nom} onChangeText={setNom} />
        <TextInput mode="outlined" label="Prénom" value={prenom} onChangeText={setPrenom} />
        <TextInput
          mode="outlined"
          label="Date de naissance"
          value={dateNaissance}
          onChangeText={setDateNaissance}
          placeholder="AAAA-MM-JJ"
        />
        <Select
          label="Sexe"
          value={sexe === "M" ? "Masculin" : "Féminin"}
          options={SEXES}
          onChange={(v) => setSexe(v === "Masculin" ? "M" : "F")}
        />
        <TextInput mode="outlined" label="N° CMU" value={idCmu} onChangeText={setIdCmu} />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Contact</Text>
        <View style={styles.readRow}>
          <View style={styles.flex1}>
            <Text style={styles.readLabel}>Téléphone actuel</Text>
            <Text style={styles.readValueMono}>{currentPatient.telephone}</Text>
          </View>
        </View>
        <TextInput
          mode="outlined"
          label="Nouveau numéro"
          value={newTelephone}
          onChangeText={setNewTelephone}
          placeholder={currentPatient.telephone}
          keyboardType="phone-pad"
        />
        <Button
          mode="outlined"
          style={styles.outlineBtn}
          disabled={!newTelephone.trim() || newTelephone.replace(/\s+/g, "") === currentPatient.telephone}
          onPress={() => {
            setPendingTelephone(newTelephone.replace(/\s+/g, ""));
            setPhoneDialogOpen(true);
          }}
        >
          Envoyer un code de confirmation
        </Button>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Santé</Text>
        <Select
          label="Groupe sanguin"
          value={groupeSanguin}
          placeholder="Non renseigné"
          options={GROUPES_SANGUINS}
          onChange={setGroupeSanguin}
        />
        <Select
          label="Région"
          value={region}
          placeholder="Non renseignée"
          options={VILLES_CI}
          onChange={setRegion}
        />
        <TextInput
          mode="outlined"
          label="Allergies"
          value={allergies}
          onChangeText={setAllergies}
          placeholder="Séparées par des virgules"
        />
        <TextInput
          mode="outlined"
          label="Pathologies chroniques"
          value={pathologies}
          onChangeText={setPathologies}
          placeholder="Séparées par des virgules"
        />
      </View>

      <Button
        mode="contained"
        buttonColor={colors.primary}
        loading={saveMutation.isPending}
        disabled={!canSave || saveMutation.isPending}
        onPress={() => saveMutation.mutate()}
      >
        Enregistrer
      </Button>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Sécurité</Text>
        <Button
          mode="outlined"
          style={styles.outlineBtn}
          icon={() => <KeyRound size={16} color={colors.primary} />}
          onPress={() => setPinDialogOpen(true)}
        >
          Changer mon code PIN
        </Button>
      </View>

      <CarteUrgence patient={currentPatient} />
      <ContactsUrgenceSection patientId={currentPatient.id} />
      <FamilySection patientId={currentPatient.id} />

      <Button
        mode="outlined"
        style={styles.outlineBtn}
        icon={() => <Share2 size={16} color={colors.primary} />}
        onPress={() => router.push("/(tabs)/partage" as never)}
      >
        Partager mon carnet (QR code)
      </Button>
      <Button mode="outlined" style={styles.outlineBtn} onPress={() => router.push("/(tabs)/soins" as never)}>
        Médecin traitant, personne de confiance, mes données
      </Button>

      <OtpConfirmDialog
        visible={phoneDialogOpen}
        onDismiss={() => setPhoneDialogOpen(false)}
        destinataire={pendingTelephone}
        title="Confirmer le nouveau numéro"
        description={
          otpActif === false
            ? `Votre numéro de connexion deviendra le ${pendingTelephone}.`
            : `Un code a été envoyé par SMS au ${pendingTelephone}.`
        }
        verifyOnServer
        onConfirmed={async (code) => {
          const updated = await updatePatientTelephone(currentPatient.id, pendingTelephone, code);
          queryClient.setQueryData(["patients", "me"], updated);
          Toast.show({ type: "success", text1: "Numéro de téléphone mis à jour" });
          setNewTelephone("");
        }}
      />

      <ChangePinDialog visible={pinDialogOpen} onDismiss={() => setPinDialogOpen(false)} />
    </Screen>
  );
}

function CarteUrgence({ patient }: { patient: PatientProfile }) {
  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts-urgence", patient.id],
    queryFn: () => emergencyContactsApi.list(patient.id),
  });
  const premier = contacts[0];

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <ShieldAlert size={18} color={colors.destructive} />
        <Text style={styles.sectionTitle}>Ma carte d'urgence PSM</Text>
      </View>
      <View style={styles.urgenceCard}>
        <Text style={styles.urgenceName}>
          {patient.prenom} {patient.nom}
        </Text>
        <Text style={styles.cardMetaSmall}>Né(e) le {patient.dateNaissance}</Text>
        <Text style={styles.readValue}>
          Groupe sanguin : <Text style={styles.bold}>{patient.groupeSanguin ?? "Non renseigné"}</Text>
        </Text>
        <Text style={styles.urgenceLabel}>⚠ ALLERGIES</Text>
        <Text style={styles.readValue}>{patient.allergies.join(" · ") || "Aucune connue"}</Text>
        <Text style={styles.urgenceLabel}>🩺 PATHOLOGIES CONNUES</Text>
        <Text style={styles.readValue}>{patient.pathologiesChroniques.join(" · ") || "Aucune"}</Text>
        <Text style={styles.urgenceLabel}>📞 URGENCE</Text>
        <Text style={styles.readValue}>
          {premier ? `${premier.prenom} ${premier.nom} — ${premier.tel}` : "Aucun contact renseigné"}
        </Text>
        <Text style={styles.readValueMono}>
          N° CMU : {patient.idCmu || "À renseigner"}
          {"\n"}
          {patient.psmId}
        </Text>
      </View>
    </View>
  );
}

const emptyContactForm = { prenom: "", nom: "", lien: LIENS[0], tel: "", tel2: "", email: "", visibiliteLabel: VISIBILITE_OPTIONS[0] };

function ContactsUrgenceSection({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyContactForm);

  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts-urgence", patientId],
    queryFn: () => emergencyContactsApi.list(patientId),
    enabled: !!patientId,
  });

  const createMutation = useMutation({
    mutationFn: (dto: CreateContactUrgencePayload) => emergencyContactsApi.create(patientId, dto),
    onSuccess: (created: ContactUrgence) => {
      queryClient.setQueryData<ContactUrgence[]>(["contacts-urgence", patientId], (prev = []) => [...prev, created]);
      Toast.show({ type: "success", text1: "Contact d'urgence ajouté" });
      setForm(emptyContactForm);
      setShowForm(false);
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de l'ajout" }),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => emergencyContactsApi.remove(patientId, id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<ContactUrgence[]>(["contacts-urgence", patientId], (prev = []) =>
        prev.filter((c) => c.id !== id),
      );
      Toast.show({ type: "success", text1: "Contact retiré" });
    },
    onError: () => Toast.show({ type: "error", text1: "Échec du retrait" }),
  });

  const canSubmit = !!form.prenom.trim() && !!form.nom.trim() && !!form.tel.trim();

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Phone size={18} color={colors.destructive} />
        <Text style={styles.sectionTitle}>Contacts d'urgence</Text>
      </View>
      <Text style={styles.cardMetaSmall}>
        Personnes à prévenir en cas d'urgence. Affichés sur votre carte d'urgence.
      </Text>

      <View style={styles.list}>
        {contacts.map((c) => (
          <View key={c.id} style={styles.readRow}>
            <View style={styles.flex1}>
              <Text style={styles.readValue}>
                {c.prenom} {c.nom} <Text style={styles.cardMetaSmall}>· {c.lien}</Text>
              </Text>
              <Text style={styles.readValueMono}>{c.tel}</Text>
            </View>
            <PressableScale onPress={() => removeMutation.mutate(c.id)}>
              <Text style={styles.removeText}>Retirer</Text>
            </PressableScale>
          </View>
        ))}
        {contacts.length === 0 && <Text style={styles.emptyText}>Aucun contact d'urgence renseigné.</Text>}
      </View>

      {showForm ? (
        <Animated.View style={styles.subForm} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
          <TextInput mode="outlined" label="Prénom" value={form.prenom} onChangeText={(v) => setForm((f) => ({ ...f, prenom: v }))} />
          <TextInput mode="outlined" label="Nom" value={form.nom} onChangeText={(v) => setForm((f) => ({ ...f, nom: v }))} />
          <Select label="Lien avec vous" value={form.lien} options={LIENS} onChange={(v) => setForm((f) => ({ ...f, lien: v }))} />
          <TextInput mode="outlined" label="Téléphone" value={form.tel} onChangeText={(v) => setForm((f) => ({ ...f, tel: v }))} keyboardType="phone-pad" />
          <TextInput mode="outlined" label="Téléphone 2 (optionnel)" value={form.tel2} onChangeText={(v) => setForm((f) => ({ ...f, tel2: v }))} keyboardType="phone-pad" />
          <TextInput mode="outlined" label="Email (optionnel)" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" />
          <Select
            label="Visibilité"
            value={form.visibiliteLabel}
            options={VISIBILITE_OPTIONS}
            onChange={(v) => setForm((f) => ({ ...f, visibiliteLabel: v }))}
          />
          <View style={styles.formActions}>
            <Button mode="outlined" style={styles.flex1} onPress={() => setShowForm(false)}>
              Annuler
            </Button>
            <Button
              mode="contained"
              buttonColor={colors.primary}
              style={styles.flex1}
              loading={createMutation.isPending}
              disabled={!canSubmit || createMutation.isPending}
              onPress={() => {
                const visibilite = (Object.keys(VISIBILITE_LABELS) as ContactUrgence["visibilite"][]).find(
                  (k) => VISIBILITE_LABELS[k] === form.visibiliteLabel,
                )!;
                createMutation.mutate({
                  prenom: form.prenom.trim(),
                  nom: form.nom.trim(),
                  lien: form.lien,
                  tel: form.tel.trim(),
                  tel2: form.tel2.trim() || undefined,
                  email: form.email.trim() || undefined,
                  visibilite,
                });
              }}
            >
              Ajouter
            </Button>
          </View>
        </Animated.View>
      ) : (
        <PressableScale style={styles.addRow} onPress={() => setShowForm(true)}>
          <Plus size={14} color={colors.primary} />
          <Text style={styles.addRowText}>Ajouter un contact d'urgence</Text>
        </PressableScale>
      )}
    </View>
  );
}

const emptyFamilyForm = { prenom: "", nom: "", relation: RELATIONS[0], roleLabel: ROLE_OPTIONS[0], dateNaissance: "" };

function FamilySection({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyFamilyForm);

  const { data: members = [] } = useQuery({
    queryKey: ["family", patientId],
    queryFn: () => familyApi.list(patientId),
    enabled: !!patientId,
  });

  const createMutation = useMutation({
    mutationFn: (dto: CreateFamilyMemberPayload) => familyApi.create(patientId, dto),
    onSuccess: (created: FamilyMember) => {
      queryClient.setQueryData<FamilyMember[]>(["family", patientId], (prev = []) => [...prev, created]);
      Toast.show({ type: "success", text1: "SMS de consentement envoyé au membre" });
      setForm(emptyFamilyForm);
      setShowForm(false);
    },
    onError: () => Toast.show({ type: "error", text1: "Échec de l'ajout" }),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => familyApi.remove(patientId, id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<FamilyMember[]>(["family", patientId], (prev = []) => prev.filter((m) => m.id !== id));
      Toast.show({ type: "success", text1: "Rattachement retiré" });
    },
    onError: () => Toast.show({ type: "error", text1: "Échec du retrait" }),
  });

  const canSubmit = !!form.prenom.trim() && !!form.nom.trim() && !!form.dateNaissance.trim();

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Users size={18} color={colors.primary} />
        <Text style={styles.sectionTitle}>Antécédents familiaux</Text>
      </View>

      <View style={styles.list}>
        {members.map((m) => (
          <View key={m.id} style={styles.readRow}>
            <View style={styles.flex1}>
              <Text style={styles.readValue}>
                {m.prenom} {m.nom} <Text style={styles.cardMetaSmall}>· {m.relation}</Text>
              </Text>
              <Text style={styles.cardMetaSmall}>
                {ROLE_LABELS[m.role]} · {m.statut === "actif" ? "Actif" : "En attente"}
              </Text>
            </View>
            <PressableScale onPress={() => removeMutation.mutate(m.id)}>
              <Text style={styles.removeText}>Retirer</Text>
            </PressableScale>
          </View>
        ))}
        {members.length === 0 && <Text style={styles.emptyText}>Aucun membre de la famille rattaché.</Text>}
      </View>

      {showForm ? (
        <Animated.View style={styles.subForm} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)}>
          <TextInput mode="outlined" label="Prénom" value={form.prenom} onChangeText={(v) => setForm((f) => ({ ...f, prenom: v }))} />
          <TextInput mode="outlined" label="Nom" value={form.nom} onChangeText={(v) => setForm((f) => ({ ...f, nom: v }))} />
          <Select label="Relation" value={form.relation} options={RELATIONS} onChange={(v) => setForm((f) => ({ ...f, relation: v as FamilyRelation }))} />
          <Select label="Rôle" value={form.roleLabel} options={ROLE_OPTIONS} onChange={(v) => setForm((f) => ({ ...f, roleLabel: v }))} />
          <TextInput
            mode="outlined"
            label="Date de naissance"
            value={form.dateNaissance}
            onChangeText={(v) => setForm((f) => ({ ...f, dateNaissance: v }))}
            placeholder="AAAA-MM-JJ"
          />
          <View style={styles.formActions}>
            <Button mode="outlined" style={styles.flex1} onPress={() => setShowForm(false)}>
              Annuler
            </Button>
            <Button
              mode="contained"
              buttonColor={colors.primary}
              style={styles.flex1}
              loading={createMutation.isPending}
              disabled={!canSubmit || createMutation.isPending}
              onPress={() => {
                const role = (Object.keys(ROLE_LABELS) as FamilyRole[]).find(
                  (k) => ROLE_LABELS[k] === form.roleLabel,
                )!;
                createMutation.mutate({
                  prenom: form.prenom.trim(),
                  nom: form.nom.trim(),
                  relation: form.relation,
                  role,
                  dateNaissance: form.dateNaissance.trim(),
                });
              }}
            >
              Ajouter
            </Button>
          </View>
        </Animated.View>
      ) : (
        <PressableScale style={styles.addRow} onPress={() => setShowForm(true)}>
          <Plus size={14} color={colors.primary} />
          <Text style={styles.addRowText}>Ajouter un membre de la famille</Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -spacing.sm },
  backText: { color: colors.mutedForeground, fontSize: 13 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: 20, fontWeight: "700" },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase" },
  readRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  flex1: { flex: 1 },
  readLabel: { fontSize: 12, color: colors.mutedForeground },
  readValue: { fontSize: 14, marginTop: 2 },
  readValueMono: { fontSize: 13, fontFamily: "monospace", marginTop: 2 },
  outlineBtn: { borderColor: colors.border },
  cardMetaSmall: { fontSize: 12, color: colors.mutedForeground },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  bold: { fontWeight: "700", color: colors.primary },
  list: { gap: spacing.sm },
  removeText: { fontSize: 12, color: colors.destructive, fontWeight: "600" },
  subForm: { gap: spacing.sm, marginTop: spacing.xs },
  formActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  addRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  addRowText: { color: colors.primary, fontSize: 13, fontWeight: "600" },
  emptyText: { fontSize: 13, color: colors.mutedForeground },
  urgenceCard: {
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 4,
    backgroundColor: "#FFFFFF",
  },
  urgenceName: { fontSize: 17, fontWeight: "700" },
  urgenceLabel: { fontSize: 11, fontWeight: "700", marginTop: spacing.xs, color: colors.destructive },
});
