import { gcm } from "@noble/ciphers/aes.js";
import { getRandomBytes } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";

// Copie locale chiffrée (AES-256-GCM) des données de santé, pour les lire sans réseau.
// La clé est générée sur l'appareil et rangée dans le trousseau (SecureStore) ; seuls les octets
// chiffrés vont dans le dossier privé de l'application. Effacé à la déconnexion.

const CLE_TROUSSEAU = "psm_cle_copie_locale";
const NONCE = 12;

let clePromise: Promise<Uint8Array> | null = null;

function hex(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += x.toString(16).padStart(2, "0");
  return s;
}

function deHex(s: string): Uint8Array {
  const b = new Uint8Array(s.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return b;
}

function cle(): Promise<Uint8Array> {
  clePromise ??= (async () => {
    const existante = await SecureStore.getItemAsync(CLE_TROUSSEAU);
    if (existante && existante.length === 64) return deHex(existante);
    const nouvelle = getRandomBytes(32);
    await SecureStore.setItemAsync(CLE_TROUSSEAU, hex(nouvelle));
    return nouvelle;
  })().catch((e) => {
    clePromise = null;
    throw e;
  });
  return clePromise;
}

// JSON réduit à l'ASCII (les autres caractères en \uXXXX, que JSON.parse relit) : 1 caractère = 1 octet,
// sans dépendre de TextEncoder/TextDecoder.
function versOctets(valeur: unknown): Uint8Array {
  const s = JSON.stringify(valeur).replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

function depuisOctets<T>(b: Uint8Array): T {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return JSON.parse(s) as T;
}

const fichier = (nom: string) => new File(Paths.document, `psm-${nom}.bin`);

export async function ecrireChiffre(nom: string, valeur: unknown): Promise<void> {
  const k = await cle();
  const nonce = getRandomBytes(NONCE);
  const chiffre = gcm(k, nonce).encrypt(versOctets(valeur));
  const tout = new Uint8Array(NONCE + chiffre.length);
  tout.set(nonce, 0);
  tout.set(chiffre, NONCE);
  const f = fichier(nom);
  if (!f.exists) f.create({ intermediates: true });
  f.write(tout);
}

/** null si absent, illisible ou altéré (le fichier est alors supprimé). */
export async function lireChiffre<T>(nom: string): Promise<T | null> {
  const f = fichier(nom);
  if (!f.exists) return null;
  try {
    const tout = await f.bytes();
    const k = await cle();
    return depuisOctets<T>(gcm(k, tout.subarray(0, NONCE)).decrypt(tout.subarray(NONCE)));
  } catch {
    effacerChiffre(nom);
    return null;
  }
}

export function effacerChiffre(nom: string): void {
  try {
    const f = fichier(nom);
    if (f.exists) f.delete();
  } catch {
    // rien à effacer
  }
}
