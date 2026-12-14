import { useState } from "react";
import { Link, useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, SegmentedButtons, Text, TextInput } from "react-native-paper";
import Toast from "react-native-toast-message";
import { useAuth } from "@/auth/auth-context";
import { ApiError } from "@/lib/api-client";
import { DeblocagePinDialog } from "@/components/ui/deblocage-pin-dialog";
import { colors, spacing } from "@/theme";

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export default function LoginScreen() {
  const { verifyPatientOtp, loginPro } = useAuth();
  const router = useRouter();
  const [phone, setPhone] = useState("+225 ");
  const [pin, setPin] = useState("");
  const [pending, setPending] = useState(false);
  /** Fenêtre de déblocage : fermée, ouverte depuis « PIN oublié », ou ouverte après un blocage. */
  const [deblocage, setDeblocage] = useState<"ferme" | "oubli" | "bloque">("ferme");
  /** Patient (téléphone + PIN) ou professionnel de santé (numéro d'ordre + PIN). */
  const [espace, setEspace] = useState<"patient" | "pro">("patient");
  const [numeroOrdre, setNumeroOrdre] = useState("");

  const connecterPro = async () => {
    if (!numeroOrdre.trim()) return Toast.show({ type: "error", text1: "Numéro d'ordre requis" });
    if (pin.length !== 4 && pin.length !== 6) return Toast.show({ type: "error", text1: "PIN à 6 chiffres requis" });
    setPending(true);
    try {
      await loginPro(numeroOrdre, pin);
      Toast.show({ type: "success", text1: "Connecté à PSM Pro" });
      router.replace("/pro/accueil");
    } catch (err) {
      Toast.show({
        type: "error",
        text1: err instanceof ApiError && err.status === 423 ? "Compte bloqué : contactez l'administrateur PSM" : errorMessage(err, "Numéro d'ordre ou PIN incorrect"),
      });
    } finally {
      setPending(false);
    }
  };

  const connecter = async (telephone: string, code: string) => {
    setPending(true);
    try {
      await verifyPatientOtp(telephone, code);
      Toast.show({ type: "success", text1: "Connexion réussie" });
      router.replace("/(tabs)/dashboard");
    } catch (err) {
      // 423 : 5 PIN erronés, le compte est bloqué jusqu'au déblocage par SMS.
      if (err instanceof ApiError && err.status === 423) {
        setPin("");
        setDeblocage("bloque");
      } else {
        Toast.show({ type: "error", text1: errorMessage(err, "Téléphone ou PIN incorrect") });
      }
    } finally {
      setPending(false);
    }
  };

  const handleLogin = async () => {
    if (!phone.trim()) return Toast.show({ type: "error", text1: "Numéro de téléphone requis" });
    if (pin.length !== 4 && pin.length !== 6) return Toast.show({ type: "error", text1: "PIN à 6 chiffres requis" });
    await connecter(phone, pin);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Text variant="headlineMedium" style={styles.title}>
          Connexion à PSM
        </Text>
        <SegmentedButtons
          value={espace}
          onValueChange={(v) => {
            setEspace(v as "patient" | "pro");
            setPin("");
          }}
          buttons={[
            { value: "patient", label: "Patient" },
            { value: "pro", label: "Professionnel" },
          ]}
        />
        <Text style={styles.subtitle}>
          {espace === "pro"
            ? "Connectez-vous avec votre numéro d'ordre et votre PIN."
            : "Connectez-vous avec votre numéro de téléphone et votre PIN."}
        </Text>

        {espace === "pro" ? (
          <View style={styles.form}>
            <TextInput
              mode="outlined"
              label="Numéro d'ordre"
              value={numeroOrdre}
              onChangeText={(v) => setNumeroOrdre(v.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="CI-MED-..."
            />
            <TextInput
              mode="outlined"
              label="Code PIN"
              value={pin}
              onChangeText={(v) => setPin(v.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
            />
            <Button mode="contained" onPress={connecterPro} loading={pending} disabled={pending} buttonColor={colors.primary}>
              Se connecter
            </Button>
            <Text style={styles.hint}>
              Toute consultation de dossier patient suppose un consentement actif, un rendez-vous, une orientation ou un accès
              d&apos;urgence justifié. PIN oublié : contactez l&apos;administrateur PSM.
            </Text>
          </View>
        ) : (
        <View style={styles.form}>
          <TextInput
            mode="outlined"
            label="Numéro de téléphone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <TextInput
            mode="outlined"
            label="Code PIN"
            value={pin}
            onChangeText={(v) => setPin(v.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
          />
          <Text style={styles.hint}>Votre code PIN. Si c'est encore un ancien code à 4 chiffres, vous en choisirez un à 6 après la connexion.</Text>
          <Button
            mode="contained"
            onPress={handleLogin}
            loading={pending}
            disabled={pending}
            buttonColor={colors.primary}
          >
            Se connecter
          </Button>
          <Button mode="text" compact onPress={() => setDeblocage("oubli")} textColor={colors.primary}>
            Code PIN oublié ou compte bloqué ?
          </Button>
        </View>

        )}

        <DeblocagePinDialog
          visible={deblocage !== "ferme"}
          bloque={deblocage === "bloque"}
          telephone={phone}
          onDismiss={() => setDeblocage("ferme")}
          onDebloque={(telephone, nouveauPin) => {
            setDeblocage("ferme");
            setPhone(telephone);
            void connecter(telephone, nouveauPin);
          }}
        />

        {espace === "patient" && (
        <View style={styles.footer}>
          <Text style={styles.footerText}>Première fois ? </Text>
          <Link href="/register" style={styles.link}>
            Créer mon carnet PSM
          </Link>
        </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Stepper({ step, labels }: { step: number; labels: string[] }) {
  return (
    <View style={styles.stepperRow}>
      {labels.map((label, i) => {
        const idx = i + 1;
        const active = idx <= step;
        return (
          <View key={label} style={styles.stepperItem}>
            <View style={[styles.stepperBar, active && styles.stepperBarActive]} />
            <Text style={[styles.stepperLabel, active && styles.stepperLabelActive]}>
              {idx}. {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.xl, paddingTop: spacing.xxl * 2, gap: spacing.lg },
  title: { fontWeight: "700" },
  subtitle: { color: colors.mutedForeground },
  stepperRow: { flexDirection: "row", gap: spacing.sm },
  stepperItem: { flex: 1 },
  stepperBar: { height: 4, borderRadius: 2, backgroundColor: colors.muted },
  stepperBarActive: { backgroundColor: colors.primary },
  stepperLabel: { fontSize: 11, marginTop: 4, color: colors.mutedForeground },
  stepperLabelActive: { color: colors.foreground, fontWeight: "600" },
  form: { gap: spacing.md },
  hint: { fontSize: 12, color: colors.mutedForeground },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: spacing.lg },
  footerText: { color: colors.mutedForeground },
  link: { color: colors.primary, fontWeight: "600" },
});
