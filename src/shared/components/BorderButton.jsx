import { useThemeColors } from "../styles/theme";
import { TouchableOpacity, View } from "react-native";
import AppText from "./AppText";
import colors from "../styles/colors";

export default function BorderButton({
                                       text,
                                       icon,
                                       iconPosition = "right",
                                       borderColor,
                                       textColor,
                                       backgroundColor = "transparent",
                                       textVariant = "M600",
                                       onPress,
                                     }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={{
        borderRadius: 24,
        borderWidth: 1,
        borderColor: borderColor ?? colors.or,
        backgroundColor,
        paddingHorizontal: 10,
        paddingVertical: 6,
        alignSelf: "flex-start",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {icon && iconPosition === "left" && (
          <View style={{ marginRight: 4 }}>{icon}</View>
        )}

        <AppText variant={textVariant} style={{ color: textColor ?? colors.or }}>
          {text}
        </AppText>

        {icon && iconPosition === "right" && (
          <View style={{ marginLeft: 4 }}>{icon}</View>
        )}
      </View>
    </TouchableOpacity>
  );
}