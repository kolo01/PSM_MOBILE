import { useEffect } from "react";
import { DeviceEventEmitter } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChangePinDialog } from "@/components/ui/change-pin-dialog";
import { useAuth } from "@/auth/auth-context";
import { CONSENTEMENT_REQUIS, fetchMe } from "@/lib/api-client";

/**
 * Les codes PIN passent à 6 chiffres. Un compte connecté avec un ancien PIN à 4 chiffres est
 * marqué par l'API (pinAChanger) et toutes ses requêtes sont refusées (428 PIN_A_CHANGER) :
 * on affiche la fenêtre de changement, non fermable (seule autre sortie : la déconnexion).
 */
export function PinGate({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const { logout } = useAuth();
  const { data: me, refetch } = useQuery({ queryKey: ["auth-me"], queryFn: fetchMe, retry: 1, staleTime: 60_000 });

  // Un 428 reçu ailleurs relance la vérification (même évènement que le consentement).
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(CONSENTEMENT_REQUIS, () => refetch());
    return () => sub.remove();
  }, [refetch]);

  if (me?.pinAChanger !== true) return <>{children}</>;

  return (
    <ChangePinDialog
      visible
      obligatoire
      onDeconnexion={() => logout()}
      onDismiss={() => {
        qc.setQueryData(["auth-me"], { ...me, pinAChanger: false });
        qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "auth-me" });
      }}
    />
  );
}
