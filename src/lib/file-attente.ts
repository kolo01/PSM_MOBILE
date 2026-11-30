import * as SecureStore from "expo-secure-store";
import { accompagnementApi, type Evaluation } from "@/lib/api/vbg";

// Déclarations saisies sans réseau : gardées chiffrées (SecureStore) jusqu'au retour du réseau,
// puis envoyées et effacées. C'est la seule donnée de « Mon accompagnement » écrite sur l'appareil,
// et seulement le temps de l'envoi.

export type DeclarationEnAttente = {
  type: string;
  etablissementId?: string;
  etablissementNom?: string;
  date: string;
  quiAOriente?: string;
  evaluation?: Evaluation;
};

const cle = (pid: string) => `psm_attente_${pid.replace(/[^a-zA-Z0-9]/g, "")}`;

export async function lireAttente(pid: string): Promise<DeclarationEnAttente[]> {
  try {
    const s = await SecureStore.getItemAsync(cle(pid));
    return s ? (JSON.parse(s) as DeclarationEnAttente[]) : [];
  } catch {
    return [];
  }
}

export async function mettreEnAttente(pid: string, d: DeclarationEnAttente): Promise<number> {
  const file = [...(await lireAttente(pid)), d];
  await SecureStore.setItemAsync(cle(pid), JSON.stringify(file));
  return file.length;
}

/** Envoie les déclarations en attente (section ouverte, réseau revenu). Renvoie le nombre envoyé. */
export async function envoyerAttente(pid: string): Promise<number> {
  const file = await lireAttente(pid);
  if (!file.length) return 0;
  const restantes: DeclarationEnAttente[] = [];
  let envoyees = 0;
  for (const d of file) {
    try {
      await accompagnementApi.declarer(pid, d);
      envoyees++;
    } catch {
      restantes.push(d);
    }
  }
  if (restantes.length) await SecureStore.setItemAsync(cle(pid), JSON.stringify(restantes));
  else await SecureStore.deleteItemAsync(cle(pid));
  return envoyees;
}
