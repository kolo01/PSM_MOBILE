import { useRouter } from "expo-router";
import { useAuth } from "@/auth/auth-context";
import { fetchMyPatientProfile } from "@/lib/api/patients";
import { accompagnementApi, cleLocaleReconnue } from "@/lib/api/vbg";

/**
 * Écrans de camouflage (calculatrice, météo, notes) : si la saisie est le code personnel, ouvre
 * « Mon accompagnement » et renvoie true ; sinon false, sans jamais signaler un code faux.
 *
 * Sans session (déconnexion, session expirée), le code est reconnu grâce à la clé locale et mène à la
 * connexion : sans cela, la personne resterait bloquée sur le camouflage. Sur un téléphone où le camouflage
 * a été choisi avant la clé locale, n'importe quel code de 4 à 6 chiffres mène à la connexion.
 */
export function useOuvertureParCode() {
  const router = useRouter();
  const { isPatient } = useAuth();
  return async (saisie: string): Promise<boolean> => {
    const code = saisie.trim();
    if (!/^\d{4,6}$/.test(code)) return false;
    if (!isPatient) {
      if ((await cleLocaleReconnue(code)) === "non") return false;
      router.replace("/login");
      return true;
    }
    try {
      const moi = await fetchMyPatientProfile();
      await accompagnementApi.deverrouiller(moi.id, code);
      router.replace("/(tabs)/accompagnement" as never);
      return true;
    } catch {
      return false;
    }
  };
}
