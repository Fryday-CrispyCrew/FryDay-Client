import { useAppColorScheme as useColorScheme } from "../../../shared/styles/themePreference";
import { useMemo } from "react";

import { TodoLottie } from "../assets/lottie";

// Preserve motion and character colors; adapt only the baked-in ground shadows.
export default function useTodoLottie(key) {
  const isDark = useColorScheme() === "dark";
  return useMemo(() => {
    const source = TodoLottie[key];
    if (!source || !isDark) return source;
    const result = JSON.parse(JSON.stringify(source));
    const visit = (node) => {
      if (!node || typeof node !== "object") return;
      if (node.ty === "fl" && Array.isArray(node.c?.k)) {
        const rgb = node.c.k.slice(0, 3).map((v) => Math.round(v * 255)).join(",");
        if (rgb === "242,242,242") node.c.k = [54 / 255, 54 / 255, 54 / 255];
        if (rgb === "250,240,236") {
          node.c.k = [1, 100 / 255, 47 / 255];
          node.o = { a: 0, k: 25 };
        }
      }
      Object.values(node).forEach(visit);
    };
    visit(result);
    return result;
  }, [key, isDark]);
}
