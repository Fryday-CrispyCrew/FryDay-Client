import React from "react";
import { StackActions } from "@react-navigation/native";
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Platform,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors, useThemeStyles } from "../../../shared/styles/theme";
import { TAB_CONFIG, HIDDEN_ROUTES } from "./tabConfig";
import { getDeepActiveRouteName } from "./navigationHelper";

export default function CustomTabBar({ state, navigation }) {
  const colors = useThemeColors();
  const styles = useThemeStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";

  const inactiveColor = isDark
    ? "rgba(250, 250, 250, 0.25)"
    : "rgba(20, 19, 18, 0.25)";

  const activeTabRoute = state.routes[state.index];
  const activeNestedRouteName = getDeepActiveRouteName(activeTabRoute);

  const shouldHide =
    !!activeNestedRouteName &&
    HIDDEN_ROUTES.includes(activeNestedRouteName);

  if (shouldHide) return null;

  const isMyPageTab = activeTabRoute?.name === "MyPage";
  const bgColor = isMyPageTab ? colors.gr : colors.wt;

  return (
    <View
      style={[
        styles.tabBar,
        {
          paddingBottom: insets.bottom,
          backgroundColor: bgColor,
          paddingTop: Platform.OS === "ios" ? 16 : 0,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { label, active, inactive } = TAB_CONFIG[route.name];
        const Icon = focused ? active : inactive;
        const color = focused ? colors.bk : inactiveColor;

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });

          if (!focused && !event.defaultPrevented) {
            if (route.name === "Group" && route.state?.key) {
              navigation.dispatch({
                ...StackActions.popToTop(),
                target: route.state.key,
              });
            }

            navigation.navigate(route.name);
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            style={styles.tabButton}
            activeOpacity={0.8}
          >
            <Icon width={24} height={24} color={color} />
            <Text style={[styles.label, { color }]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  tabBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 0,
    elevation: 0,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: "3%",
    height: 46,
  },
  label: {
    fontFamily: "Pretendard-Medium",
    fontSize: 10,
    lineHeight: 10 * 1.5,
  },
});