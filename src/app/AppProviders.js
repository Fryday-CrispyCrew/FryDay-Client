import * as NavigationBar from "expo-navigation-bar";
import { useAppColorScheme } from "../shared/styles/themePreference";
import { initializeThemePreference } from "../shared/styles/themePreference";
import { vars } from "nativewind";
import { useThemeColors, themeVariables } from "../shared/styles/theme";
import { queueGroupNotification, flushGroupNotification, queueGroupTarget } from "../notifications/lib/groupNotificationNavigation";
// src/app/AppProviders.js
import React, {useEffect, useState} from "react";
import {AppState, Linking, View, Platform} from "react-native";
import {parseInviteCode} from "../features/group/lib/groupInviteLink";
import NetInfo from "@react-native-community/netinfo";
import {NavigationContainer, DefaultTheme} from "@react-navigation/native";
import {
  QueryClientProvider,
  onlineManager,
  focusManager,
  useIsFetching,
  useIsMutating,
} from "@tanstack/react-query";
import {queryClient} from "../shared/lib/queryClient";
import {useFonts} from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import {GestureHandlerRootView} from "react-native-gesture-handler";
import {ReducedMotionConfig, ReduceMotion} from "react-native-reanimated";
import {SafeAreaProvider} from "react-native-safe-area-context";
import {BottomSheetModalProvider} from "@gorhom/bottom-sheet";
import {CenterToastHost} from "../shared/components/toast/CenterToast";
import ModalHost from "../shared/components/modal/ModalHost";
import {navigationRef} from "../shared/lib/navigationRef";
import {getColdStartNotificationPromise} from "../notifications/background/registerBackgroundHandlers";
import {logNotificationClick} from "../notifications/lib/logNotificationClick";

export default function AppProviders({children}) {
  const colors = useThemeColors();
  const isDark = useAppColorScheme() === "dark";
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const syncNavigationBar = () => {
      void NavigationBar.setButtonStyleAsync(isDark ? "light" : "dark").catch(() => {});
    };
    syncNavigationBar();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") syncNavigationBar();
    });
    return () => subscription.remove();
  }, [isDark]);
  const [themeReady, setThemeReady] = useState(false);
  useEffect(() => {
    initializeThemePreference().catch(() => {}).finally(() => setThemeReady(true));
  }, []);
  const navigationTheme = { ...DefaultTheme, dark: isDark, colors: { ...DefaultTheme.colors, background: colors.wt, card: colors.wt, text: colors.bk, border: colors.gr100, primary: colors.or } };
  const [fontsLoaded] = useFonts({
    "Pretendard-Regular": require("../shared/assets/fonts/Pretendard-Regular.otf"),
    "Pretendard-Medium": require("../shared/assets/fonts/Pretendard-Medium.otf"),
    "Pretendard-SemiBold": require("../shared/assets/fonts/Pretendard-SemiBold.otf"),
    "Pretendard-Bold": require("../shared/assets/fonts/Pretendard-Bold.otf"),
  });

  useEffect(() => {
    // Cold start 알림 클릭 로그: FCM 알림과 Notifee 알림 두 경로 모두 커버.
    // HomeScreen/FCMInitializer에 의존하지 않고 앱 마운트 즉시 처리.
    Promise.resolve(getColdStartNotificationPromise())
      .then((data) => {
        if (data) {
          void queueGroupNotification(data).catch(() => {});
          logNotificationClick(data, "cold_start");
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    // 그룹 초대 링크: 꺼진 앱이 링크로 켜진 경우(getInitialURL)와 켜져 있던 앱이 받은 경우(url 이벤트) 모두 처리.
    const queueInvite = (url) => {
      const code = parseInviteCode(url);
      if (!code) return;
      void queueGroupTarget({ screen: "GroupJoin", params: { code, linkReceivedAt: Date.now() } }).catch(() => {});
    };

    Linking.getInitialURL().then(queueInvite).catch(() => {});
    const subscription = Linking.addEventListener("url", ({ url }) => queueInvite(url));

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // 네트워크 상태 변화 감지
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      onlineManager.setOnline(Boolean(state.isConnected));
    });

    // 앱 포커스 상태 감지 (백그라운드 → 포그라운드)
    const subscription = AppState.addEventListener("change", (status) => {
      focusManager.setFocused(status === "active");
      if (status === "active") void flushGroupNotification().catch(() => {});
    });

    return () => {
      unsubscribeNet && unsubscribeNet();
      subscription && subscription.remove();
    };
  }, []);

  // ✅ 폰트가 다 로딩되면 네이티브 스플래시 숨기기
  useEffect(() => {
    if (fontsLoaded && themeReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, themeReady]);

  if (!fontsLoaded || !themeReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{flex: 1, backgroundColor: colors.wt}}>
      <View style={[{flex: 1, backgroundColor: colors.wt}, vars(themeVariables(colors))]}>
      <ReducedMotionConfig mode={ReduceMotion.Never} />
      {/* ⭐ 제일 바깥 */}
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          {/* ⭐ SafeArea 컨텍스트 */}
          <QueryClientProvider client={queryClient}>
            <NavigationContainer theme={navigationTheme} ref={navigationRef} onReady={() => { void flushGroupNotification().catch(() => {}); }} onStateChange={() => { void flushGroupNotification().catch(() => {}); }}>{children}</NavigationContainer>
            <CenterToastHost />
            <ModalHost />
          </QueryClientProvider>
        </BottomSheetModalProvider>
      </SafeAreaProvider>
      </View>
    </GestureHandlerRootView>
  );
}
