import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { useSyncExternalStore } from "react";

export const THEME_PREFERENCE_KEY = "appearancePreference";
let systemMode = Appearance.getColorScheme() ?? "light";
let manualMode = null;
let initialization;
let revision = 0;
let pendingWrite = Promise.resolve();
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());
const snapshot = () => manualMode ?? systemMode;
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const persist = (value) => {
  const write = pendingWrite.catch(() => {}).then(() =>
    value === null
      ? AsyncStorage.removeItem(THEME_PREFERENCE_KEY)
      : AsyncStorage.setItem(THEME_PREFERENCE_KEY, JSON.stringify(value)),
  );
  pendingWrite = write;
  return write;
};

// Never override native Appearance: it must keep reporting OS changes.
Appearance.addChangeListener(({ colorScheme }) => {
  const next = colorScheme ?? "light";
  if (next === systemMode) return;
  systemMode = next;
  manualMode = null;
  revision += 1;
  emit();
  void persist(null).catch(() => {});
});

export function useAppColorScheme() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function initializeThemePreference() {
  if (!initialization) {
    const startedAt = revision;
    initialization = AsyncStorage.getItem(THEME_PREFERENCE_KEY).then((raw) => {
      if (revision !== startedAt) return;
      let saved;
      try { saved = JSON.parse(raw); } catch {}
      // A system change while the app was closed also supersedes the saved switch.
      if (saved?.systemMode === systemMode && ["dark", "light"].includes(saved.mode)) {
        manualMode = saved.mode;
        emit();
      } else if (raw) {
        return persist(null);
      }
    });
  }
  return initialization;
}

export async function setThemePreference(isDark) {
  const mode = isDark ? "dark" : "light";
  const requestedAt = ++revision;
  await persist({ mode, systemMode });
  // A later system change or switch selection wins over this pending save.
  if (requestedAt !== revision) return;
  manualMode = mode;
  emit();
}
