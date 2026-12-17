import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { useOtpActif } from "@/hooks/use-otp-actif";
import { ApiError, confirmerDeblocagePin, demanderDeblocagePin } from "@/lib/api-client";
import { colors, radius, spacing } from "@/theme";

const SIX_CHIFFRES = /^\d{6}$/;
const chiffres = (v: string) => v.replace(/\D/g, "").slice(0, 6);

interface DeblocagePinDialogProps {
  visible: boolean;
  onDismiss: () => void;
  /** Numéro déjà saisi sur l'écran de connexion. */
  telephone: string;
  /** Ouvert après un blocage (5 PIN erronés) plutôt que depuis « PIN oublié ». */
  bloque?: boolean;
  /** Appelé avec le numéro et le nouveau PIN, pour connecter la patiente aussitôt. */
  onDebloque: (telephone: string, nouveauPin: string) => void;
}

/**
 * Déblocage par SMS (décision du 11/11/2026) : un code est envoyé au numéro, la patiente le
 * saisit et choisit un nouveau PIN à 6 chiffres. Sert aussi de « PIN oublié ».
 * OTP coupés côté API (OTP_ACTIF=0) : pas de SMS, la patiente est renvoyée vers le support, qui lui
 * donne un code PIN provisoire depuis l'espace admin.
 */
export function DeblocagePinDialog({ visible, onDismiss, telephone, bloque, onDebloque }: DeblocagePinDialogProps) {
  const [etape, setEtape] = useState<"numero" | "code">("numero");
  const [numero, setNumero] = useState(telephone);
  const [code, setCode] = useState("");
  const [nouveauPin, setNouveauPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const otpActif = useOtpActif();
  const [refusSms, setRefusSms] = useState(false);
  const parSupport = otpActif === false || refusSms;

  useEffect(() => {
    if (!visible) return;
    setEtape("numero");
    setNumero(telephone);
    setCode("");
    setNouveauPin("");
    setConfirmation("");
  }, [visible, telephone]);

  const erreur = (err: unknown, defaut: string) =>
    Toast.show({ type: "error", text1: err instanceof ApiError ? err.message : defaut });

  const envoyerCode = async () => {
    setPending(true);
    try {
      await demanderDeblocagePin(numero);
      Toast.show({ type: "success", text1: "Code envoyé par SMS" });
      setEtape("code");
    } catch (err) {
      // 403 : déblocage par SMS suspendu (OTP coupés), on affiche la marche à suivre.
      if (err instanceof ApiError && err.status === 403) {
        setRefusSms(true);
        return;
      }
      erreur(err, "Échec de l'envoi du SMS");
    } finally {
      setPending(false);
    }
  };

  const valider = async () => {
    if (nouveauPin !== confirmation) {
      Toast.show({ type: "error", text1: "Les deux codes PIN ne correspondent pas" });
      return;
    }
    setPending(true);
    try {
      await confirmerDeblocagePin(numero, code, nouveauPin);
      Toast.show({ type: "success", text1: "Compte débloqué, nouveau code PIN enregistré" });
      onDebloque(numero, nouveauPin);
    } catch (err) {
      erreur(err, "Échec du déblocage");
    } finally {
      setPending(false);
    }
  };

  const peutValider = SIX_CHIFFRES.test(code) && SIX_CHIFFRES.test(nouveauPin) && nouveauPin === confirmation;

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>{bloque ? "Compte bloqué" : "Code PIN oublié"}</Dialog.Title>
        <Dialog.Content>
          {parSupport ? (
            <>
              <Text style={styles.hint}>
                {bloque ? "Après 5 codes PIN erronés, votre compte est bloqué." : "Vous avez oublié votre code PIN ?"}
              </Text>
              <View style={styles.support}>
                <Text style={styles.supportTitre}>Contactez le support PSM</Text>
                <Text style={styles.supportTexte}>
                  Le déblocage par SMS est suspendu pour le moment. Un administrateur PSM vérifie votre identité et vous
                  donne un code PIN provisoire. À la connexion, vous choisirez votre nouveau code PIN.
                </Text>
              </View>
            </>
          ) : etape === "numero" ? (
            <>
              <Text style={styles.hint}>
                {bloque
                  ? "Après 5 codes PIN erronés, votre compte est bloqué. Recevez un code par SMS pour le débloquer et choisir un nouveau PIN."
                  : "Recevez un code par SMS pour choisir un nouveau code PIN."}
              </Text>
              <TextInput
                mode="outlined"
                label="Numéro de téléphone"
                value={numero}
                onChangeText={setNumero}
                keyboardType="phone-pad"
              />
            </>
          ) : (
            <>
              <Text style={styles.hint}>Saisissez le code reçu au {numero}, puis votre nouveau code PIN (6 chiffres), deux fois.</Text>
              <TextInput
                mode="outlined"
                label="Code reçu par SMS"
                value={code}
                onChangeText={(v) => setCode(chiffres(v))}
                keyboardType="number-pad"
                maxLength={6}
                style={styles.input}
              />
              <TextInput
                mode="outlined"
                label="Nouveau code PIN (6 chiffres)"
                value={nouveauPin}
                onChangeText={(v) => setNouveauPin(chiffres(v))}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                style={styles.input}
              />
              <TextInput
                mode="outlined"
                label="Confirmer le nouveau code PIN"
                value={confirmation}
                onChangeText={(v) => setConfirmation(chiffres(v))}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                style={styles.input}
              />
              <Button compact onPress={envoyerCode} disabled={pending} style={styles.renvoyer} textColor={colors.primary}>
                Renvoyer le code
              </Button>
            </>
          )}
        </Dialog.Content>
        <Dialog.Actions>
          {parSupport ? (
            <Button onPress={onDismiss} textColor={colors.primary}>
              J'ai compris
            </Button>
          ) : (
          <>
          <Button onPress={onDismiss} disabled={pending}>
            Annuler
          </Button>
          {etape === "numero" ? (
            <Button onPress={envoyerCode} loading={pending} disabled={!numero.trim() || pending} textColor={colors.primary}>
              Recevoir le code
            </Button>
          ) : (
            <Button onPress={valider} loading={pending} disabled={!peutValider || pending} textColor={colors.primary}>
              Débloquer
            </Button>
          )}
          </>
          )}
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.mutedForeground, marginBottom: spacing.sm },
  input: { marginTop: spacing.xs },
  renvoyer: { alignSelf: "flex-start", marginTop: spacing.xs },
  support: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.sm,
    backgroundColor: colors.muted,
  },
  supportTitre: { fontWeight: "600", marginBottom: spacing.xs },
  supportTexte: { color: colors.mutedForeground },
});
