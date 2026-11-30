import { useAppColorScheme as useColorScheme } from "./themePreference";
import { useMemo } from "react";

import light from "./colors";
import dark from "./darkColors";

export const darkPalette = {
  ...light, ...dark,
  bk: dark.text,
  wt: dark.surface,
  bk25: dark.text25, bk50: dark.text50, bk75: dark.text75,
  wt25: dark.surface25, wt50: dark.surface50, wt75: dark.surface75,
};

export function useThemeColors() {
  return useColorScheme() === "dark" ? darkPalette : light;
}

// Server category colors remain unchanged in data; only their presentation changes.
export function resolveThemeColor(value, palette) {
  if (palette === light || typeof value !== "string") return value;
  const key = Object.keys(light).find((key) => light[key].toLowerCase() === value.toLowerCase());
  if (key) return palette[key];
  if (["#fff", "#ffffff", "white"].includes(value.toLowerCase())) return palette.wt;
  if (["#000", "#000000", "#141312", "black"].includes(value.toLowerCase())) return palette.bk;
  return value;
}

export function useThemeStyles(styles) {
  const colors = useThemeColors();
  return useMemo(() => {
    const map = (value) => {
      if (Array.isArray(value)) return value.map(map);
      if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, map(item)]));
      return resolveThemeColor(value, colors);
    };
    return map(styles);
  }, [styles, colors]);
}

export function themeVariables(palette) {
  return Object.fromEntries(Object.entries(palette).map(([key, value]) => {
    if (value.startsWith("#")) {
      const rgb = [1, 3, 5].map((offset) => parseInt(value.slice(offset, offset + 2), 16)).join(" ");
      return [`--color-${key}`, rgb];
    }
    return [`--color-${key}`, value];
  }));
}
