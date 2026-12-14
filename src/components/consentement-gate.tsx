import { useEffect } from "react";
import { DeviceEventEmitter } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { ConsentementModal } from "@/components/ui/consentement-modal";
import { useAuth } from "@/auth/auth-context";
import { ApiError, CONSENTEMENT_REQUIS } from "@/lib/api-client";
import { consentementApi } from "@/lib/api/consentement";

/**
 * Tant que le patient n'a pas accepté la version en vigueur des CGU et de la politique de
 * confidentialité, l'API répond 428 à toutes ses requêtes : on affiche la fenêtre d'acceptation
 * (seule sortie : la déconnexion) et l'espace n'est rendu qu'une fois le consentement à jour.
 * Si la route n'existe pas (API pas encore déployée), on laisse passer.
 */
export function ConsentementGate({ children, mode = "patient" }: { children: React.ReactNode; mode?: "patient" | "pro" }) {
  const qc = useQueryClient();
  const { logout } = useAuth();
  const { data: etat, isError, refetch } = useQuery({ queryKey: ["consentement"], queryFn: consentementApi.etat, retry: 1 });

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(CONSENTEMENT_REQUIS, () => refetch());
    return () => sub.remove();
  }, [refetch]);

  const accepter = useMutation({
    mutationFn: (version: string) => consentementApi.accepter(version, mode),
    onSuccess: (e) => {
      qc.setQueryData(["consentement"], e);
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "consentement" });
      Toast.show({ type: "success", text1: "Merci, votre accord est enregistré" });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) qc.invalidateQueries({ queryKey: ["legal"] });
      Toast.show({ type: "error", text1: e instanceof ApiError ? e.message : "Échec de l'enregistrement" });
    },
  });

  if (isError || etat?.aJour) return <>{children}</>;
  if (!etat) return null;

  const premiereFois = !etat.versionAcceptee;
  if (mode === "pro")
    return (
      <ConsentementModal
        visible
        obligatoire
        mode="pro"
        pending={accepter.isPending}
        onAccept={(v) => accepter.mutate(v)}
        onDismiss={() => logout()}
        titre={premiereFois ? "Charte des professionnels" : "La charte a évolué"}
        description="Pour accéder aux dossiers de vos patients, vous devez accepter la charte en vigueur."
        libelleAccepter="J'accepte la charte"
        libelleRefus="Me déconnecter"
      />
    );
  return (
    <ConsentementModal
      visible
      obligatoire
      pending={accepter.isPending}
      onAccept={(v) => accepter.mutate(v)}
      onDismiss={() => logout()}
      titre={premiereFois ? "Conditions et confidentialité" : "Nos conditions ont évolué"}
      description={
        premiereFois
          ? "Pour continuer à utiliser votre carnet, lisez et acceptez les conditions d'utilisation et la politique de confidentialité."
          : "Une nouvelle version des conditions est en vigueur. Lisez-la et acceptez-la pour continuer à utiliser votre carnet."
      }
      libelleAccepter="J'accepte"
      libelleRefus="Me déconnecter"
    />
  );
}
