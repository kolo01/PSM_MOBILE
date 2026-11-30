import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { ApiError, changePin } from "@/lib/api-client";
import { colors, spacing } from "@/theme";

/** Le PIN actuel peut encore être un ancien PIN à 4 chiffres ; tout nouveau PIN en a 6. */
const PIN_ACTUEL = /^\d{4}(\d{2})?$/;
const PIN_NOUVEAU = /^\d{6}$/;

interface ChangePinDialogProps {
  visible: boolean;
  onDismiss: () => void;
  /** Changement imposé (ancien PIN à 4 chiffres) : pas d'annulation, seule sortie la déconnexion. */
  obligatoire?: boolean;
  onDeconnexion?: () => void;
}

/** Changement de PIN self-service : exige le PIN actuel, pas d'OTP (même principe qu'un
 * changement de mot de passe — voir AuthService.changePin côté API). */
export function ChangePinDialog({ visible, onDismiss, obligatoire, onDeconnexion }: ChangePinDialogProps) {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
  }, [visible]);

  const canSubmit =
    PIN_ACTUEL.test(currentPin) && PIN_NOUVEAU.test(newPin) && newPin === confirmPin;

  const submit = async () => {
    if (!PIN_NOUVEAU.test(newPin)) {
      Toast.show({ type: "error", text1: "Le nouveau PIN doit contenir 6 chiffres" });
      return;
    }
    if (newPin === currentPin) {
      Toast.show({ type: "error", text1: "Le nouveau PIN doit être différent de l'actuel" });
      return;
    }
    if (newPin !== confirmPin) {
      Toast.show({ type: "error", text1: "Les deux nouveaux PIN ne correspondent pas" });
      return;
    }
    setPending(true);
    try {
      await changePin(currentPin, newPin);
      Toast.show({ type: "success", text1: "Code PIN modifié avec succès" });
      onDismiss();
    } catch (err) {
      Toast.show({
        type: "error",
        text1: err instanceof ApiError ? err.message : "Échec de la modification du PIN",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={obligatoire ? undefined : onDismiss} dismissable={!obligatoire} dismissableBackButton={!obligatoire}>
        <Dialog.Title>{obligatoire ? "Choisissez un nouveau code PIN" : "Changer mon code PIN"}</Dialog.Title>
        <Dialog.Content>
          <Text style={styles.hint}>
            {obligatoire
              ? "Pour mieux protéger votre compte, les codes PIN passent à 6 chiffres. Saisissez votre code actuel (4 chiffres), puis choisissez-en un nouveau."
              : "Saisissez votre PIN actuel puis le nouveau (6 chiffres), deux fois."}
          </Text>
          <TextInput
            mode="outlined"
            label="PIN actuel"
            value={currentPin}
            onChangeText={(v) => setCurrentPin(v.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            style={styles.input}
          />
          <TextInput
            mode="outlined"
            label="Nouveau PIN (6 chiffres)"
            value={newPin}
            onChangeText={(v) => setNewPin(v.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            style={styles.input}
          />
          <TextInput
            mode="outlined"
            label="Confirmer le nouveau PIN"
            value={confirmPin}
            onChangeText={(v) => setConfirmPin(v.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            style={styles.input}
          />
        </Dialog.Content>
        <Dialog.Actions>
          {obligatoire ? (
            <Button onPress={onDeconnexion} disabled={pending}>
              Me déconnecter
            </Button>
          ) : (
            <Button onPress={onDismiss} disabled={pending}>
              Annuler
            </Button>
          )}
          <Button onPress={submit} loading={pending} disabled={!canSubmit || pending} textColor={colors.primary}>
            Valider
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.mutedForeground, marginBottom: spacing.sm },
  input: { marginTop: spacing.xs },
});
