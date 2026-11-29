import { useColorScheme } from "react-native";
import light from "../../../shared/styles/colors";
import dark from "../../../shared/styles/darkColors";

export default function useAuthTheme() {
  const isDark = useColorScheme() === "dark";
  return {
    isDark,
    colors: isDark ? { ...dark, bk: dark.text, wt: dark.surface } : light,
  };
}
