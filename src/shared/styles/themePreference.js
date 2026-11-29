import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";

export const THEME_PREFERENCE_KEY = "appearancePreference";
let initialization;
let pendingWrite = Promise.resolve();

export function initializeThemePreference() {
  if (!initialization) {
    initialization = AsyncStorage.getItem(THEME_PREFERENCE_KEY).then((value) => {
      Appearance.setColorScheme(value === "dark" || value === "light" ? value : null);
    });
  }
  return initialization;
}

export function setThemePreference(isDark) {
  const value = isDark ? "dark" : "light";
  // Persist first: a failed write must not leave the switch pretending it was saved.
  const write = pendingWrite.catch(() => {}).then(async () => {
    await AsyncStorage.setItem(THEME_PREFERENCE_KEY, value);
    Appearance.setColorScheme(value);
  });
  pendingWrite = write;
  return write;
}
