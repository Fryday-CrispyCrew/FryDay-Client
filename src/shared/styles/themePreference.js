import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance, AppState } from "react-native";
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
function syncSystemMode(colorScheme) {
  const next = colorScheme ?? "light";
  if (next === systemMode) return;
  systemMode = next;
  manualMode = null;
  revision += 1;
  emit();
  void persist(null).catch(() => {});
}
Appearance.addChangeListener(({ colorScheme }) => syncSystemMode(colorScheme));
AppState.addEventListener("change", (state) => {
  if (state === "active") syncSystemMode(Appearance.getColorScheme());
});

// Clear native overrides left by the previous switch implementation, including
// across Fast Refresh. Removing the old JS call alone does not reset UIWindow.
Appearance.setColorScheme(null);
syncSystemMode(Appearance.getColorScheme());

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
