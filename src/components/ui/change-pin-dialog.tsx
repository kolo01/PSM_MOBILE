import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { ApiError, changePin } from "@/lib/api-client";
import { colors, spacing } from "@/theme";

const PIN_PATTERN = /^\d{4}(\d{2})?$/;

interface ChangePinDialogProps {
  visible: boolean;
  onDismiss: () => void;
}

/** Changement de PIN self-service : exige le PIN actuel, pas d'OTP (même principe qu'un
 * changement de mot de passe — voir AuthService.changePin côté API). */
export function ChangePinDialog({ visible, onDismiss }: ChangePinDialogProps) {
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
    PIN_PATTERN.test(currentPin) && PIN_PATTERN.test(newPin) && newPin === confirmPin;

  const submit = async () => {
    if (!PIN_PATTERN.test(newPin)) {
      Toast.show({ type: "error", text1: "Le nouveau PIN doit contenir 4 ou 6 chiffres" });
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
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Changer mon code PIN</Dialog.Title>
        <Dialog.Content>
          <Text style={styles.hint}>Saisissez votre PIN actuel puis le nouveau, deux fois.</Text>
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
            label="Nouveau PIN"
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
          <Button onPress={onDismiss} disabled={pending}>
            Annuler
          </Button>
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
