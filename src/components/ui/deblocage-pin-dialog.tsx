import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { ApiError, confirmerDeblocagePin, demanderDeblocagePin } from "@/lib/api-client";
import { colors, spacing } from "@/theme";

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
 */
export function DeblocagePinDialog({ visible, onDismiss, telephone, bloque, onDebloque }: DeblocagePinDialogProps) {
  const [etape, setEtape] = useState<"numero" | "code">("numero");
  const [numero, setNumero] = useState(telephone);
  const [code, setCode] = useState("");
  const [nouveauPin, setNouveauPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);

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
          {etape === "numero" ? (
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
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.mutedForeground, marginBottom: spacing.sm },
  input: { marginTop: spacing.xs },
  renvoyer: { alignSelf: "flex-start", marginTop: spacing.xs },
});
