import { useNetworkState } from "expo-network";

/** true quand l'appareil n'a pas de réseau (ou pas d'accès à Internet). */
export function useHorsLigne(): boolean {
  const etat = useNetworkState();
  return etat.isConnected === false || etat.isInternetReachable === false;
}
