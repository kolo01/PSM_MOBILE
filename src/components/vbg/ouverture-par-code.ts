import { useRouter } from "expo-router";
import { useAuth } from "@/auth/auth-context";
import { fetchMyPatientProfile } from "@/lib/api/patients";
import { accompagnementApi } from "@/lib/api/vbg";

/**
 * Écrans de camouflage (calculatrice, météo, notes) : si la saisie est le code personnel, ouvre
 * « Mon accompagnement » et renvoie true ; sinon false, sans jamais signaler un code faux.
 */
export function useOuvertureParCode() {
  const router = useRouter();
  const { isPatient } = useAuth();
  return async (saisie: string): Promise<boolean> => {
    const code = saisie.trim();
    if (!/^\d{4,6}$/.test(code) || !isPatient) return false;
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
