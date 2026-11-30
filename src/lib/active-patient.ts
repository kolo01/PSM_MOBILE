// Carnet affiché : le sien ou celui d'un proche (enfant, personne à charge). Persisté dans SecureStore.
import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

const KEY = "psm_active_patient";
let current: string | null = null;
const listeners = new Set<() => void>();

// Lecture initiale (asynchrone) au démarrage de l'application.
SecureStore.getItemAsync(KEY)
  .then((v) => {
    current = v;
    listeners.forEach((l) => l());
  })
  .catch(() => undefined);

export function setActivePatientId(id: string | null): void {
  current = id;
  listeners.forEach((l) => l());
  (id ? SecureStore.setItemAsync(KEY, id) : SecureStore.deleteItemAsync(KEY)).catch(() => undefined);
}

export function useActivePatientId(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => current,
  );
}
