import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import Toast from "react-native-toast-message";
import { useAuth } from "@/auth/auth-context";
import { useHorsLigne } from "@/lib/reseau";
import { envoyerFile, useSaisiesEnAttente, type Saisie } from "@/lib/saisies-hors-ligne";

const RUBRIQUES: Record<Saisie["type"], string[]> = {
  constante: ["vitals", "protocols"],
  "mesure-protocole": ["protocols", "vitals"],
  vaccin: ["vaccinations"],
  medicament: ["medicaments"],
  clinique: ["clinique"],
  message: ["messages", "conversations"],
};

/** Envoie les saisies gardées hors ligne dès que le réseau revient (et au démarrage s'il y en a). */
export function SynchroHorsLigne() {
  const { user } = useAuth();
  const horsLigne = useHorsLigne();
  const enAttente = useSaisiesEnAttente();
  const qc = useQueryClient();

  useEffect(() => {
    if (!user || horsLigne || enAttente === 0) return;
    let actif = true;
    void envoyerFile().then(({ envoyees, refusees }) => {
      if (!actif) return;
      const rubriques = new Set(envoyees.flatMap((s) => RUBRIQUES[s.type]));
      rubriques.forEach((r) => void qc.invalidateQueries({ queryKey: [r] }));
      if (envoyees.length)
        Toast.show({
          type: "success",
          text1: envoyees.length > 1 ? `${envoyees.length} saisies envoyées` : "Saisie envoyée",
          text2: "Faites hors ligne, elles sont maintenant dans votre carnet.",
        });
      if (refusees)
        Toast.show({
          type: "error",
          text1: refusees > 1 ? `${refusees} saisies refusées` : "Une saisie refusée",
          text2: "Le serveur ne les a pas acceptées : refaites-les depuis la rubrique concernée.",
        });
    });
    return () => {
      actif = false;
    };
  }, [user, horsLigne, enAttente, qc]);

  return null;
}
