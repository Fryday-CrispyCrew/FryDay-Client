import useAuthTheme from "../../hooks/useAuthTheme";
import { StatusBar } from "react-native";
import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Image,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppText from "../../../../shared/components/AppText";

import { kakaoGetAccessToken } from "../../lib/kakao";
import { naverGetAccessToken } from "../../lib/naver";
import { appleGetIdToken } from "../../lib/apple";

import { useCreateAppleLoginMutation } from "../../queries/socialLogin/useCreateAppleLoginMutation";
import { useCreateSocialLoginMutation } from "../../queries/socialLogin/useCreateSocialLoginMutation";
import { useCreateConsentMutation } from "../../queries/consent/useCreateConsentMutation";
import analytics from "@react-native-firebase/analytics";

import {
  ONBOARDING_STEP,
  STEP_KEY,
} from "../../../../shared/constants/onboardingStep";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

function nextRoute(status) {
  switch (status) {
    case ONBOARDING_STEP.NEEDS_AGREEMENT:
      return "Consent";
    case ONBOARDING_STEP.NEEDS_NICKNAME:
      return "Naming";
    case ONBOARDING_STEP.NEEDS_ONBOARDING:
      return "Onboarding";
    case ONBOARDING_STEP.COMPLETED:
      return "Main";
    default:
      return "Consent";
  }
}

export default function LoginScreen({ navigation }) {
  const { isDark, colors } = useAuthTheme();
  const { width, height } = useWindowDimensions();
  const iconSize = useMemo(
    () => Math.max(48, Math.min(56, width * 0.14)),
    [width],
  );

  useEffect(() => {
    const trackFirstAuthView = async () => {
      const tracked = await SecureStore.getItemAsync("hasTrackedAuthView");

      if (!tracked) {
        await analytics().logEvent("auth_view");
        await SecureStore.setItemAsync("hasTrackedAuthView", "true");
      }
    };

    trackFirstAuthView().catch(() => {});
  }, []);

  const { mutateAsync: createConsentAsync } = useCreateConsentMutation();

  const { mutateAsync: createSocialLogin } = useCreateSocialLoginMutation();
  const { mutateAsync: createAppleLogin } = useCreateAppleLoginMutation();

  const [loading, setLoading] = useState(false);

  const afterLogin = async (data) => {
    let status = data?.onboardingStatus;
    const nickname = String(data?.user?.nickname ?? "").trim();

    if (status === ONBOARDING_STEP.NEEDS_NICKNAME && nickname.length >= 2) {
      status = ONBOARDING_STEP.COMPLETED;
    }

    await AsyncStorage.setItem(
      STEP_KEY,
      status ?? ONBOARDING_STEP.NEEDS_AGREEMENT,
    );

    const target = nextRoute(status);

    await analytics().logEvent("login_success", { target });

    const rootNav = navigation.getParent("root") ?? navigation.getParent();
    rootNav?.reset({
      index: 0,
      routes: [
        {
          name: target,
          params: { isNewUser: status === ONBOARDING_STEP.NEEDS_AGREEMENT },
        },
      ],
    });
  };

  const onPressKakao = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const token = await kakaoGetAccessToken();
      const data = await createSocialLogin({
        provider: "KAKAO",
        accessToken: token,
        skipErrorToast: true,
      });
      await afterLogin(data);
    } catch (e) {
      // console.log("ERR status", e?.response?.status);
      // console.log("ERR data", e?.response?.data);
      // console.log("ERR headers", e?.response?.headers);
      // console.log("ERR message", e?.message);
    } finally {
      setLoading(false);
    }
  };

  const onPressNaver = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const token = await naverGetAccessToken();
      const data = await createSocialLogin({
        provider: "NAVER",
        accessToken: token,
        skipErrorToast: true,
      });
      await afterLogin(data);
    } catch (e) {
      // console.log(e);
    } finally {
      setLoading(false);
    }
  };

  const onPressApple = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const idToken = await appleGetIdToken();
      const data = await createAppleLogin({ idToken, skipErrorToast: true });
      await afterLogin(data);
    } catch (e) {
      // console.log(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: isDark ? colors.wt : "#FF4D00" }} edges={["top"]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={isDark ? colors.wt : "#FF4D00"} />
      <Image
        source={isDark ? require("../../assets/png/login-dark-bg.png") : require("../../assets/png/login-bg.png")}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
        }}
        resizeMode="cover"
      />

      <View className="flex-1 px-5">
        <View className="flex-[6] items-center justify-center"></View>

        <View
          className="flex-[4] justify-start"
          style={{ paddingTop: Math.max(8, height * 0.02) }}
        >
          <View
            className="flex-row items-center justify-center mb-6 self-center"
            style={{ width: Math.min(240, width * 0.62) }}
          >
            <View className="flex-1 h-[1px]" style={{ backgroundColor: isDark ? colors.surface25 : colors.wt25 }} />
            <AppText variant="M500" className="mx-4" style={{ color: isDark ? colors.surface75 : colors.wt75 }}>
              간편하게 시작하기
            </AppText>
            <View className="flex-1 h-[1px]" style={{ backgroundColor: isDark ? colors.surface25 : colors.wt25 }} />
          </View>

          <View
            className="flex-row justify-center"
            style={{ columnGap: Math.min(32, width * 0.07), marginBottom: 18 }}
          >
            {[
              {
                label: "카카오",
                img: require("../../assets/png/login-kakao.png"),
                onPress: onPressKakao,
              },
              {
                label: "네이버",
                img: require("../../assets/png/login-naver.png"),
                onPress: onPressNaver,
              },
              ...(Platform.OS === "ios"
                ? [
                    {
                      label: "Apple",
                      img: require("../../assets/png/login-apple.png"),
                      onPress: onPressApple,
                    },
                  ]
                : []),
            ].map((it) => (
              <View key={it.label} className="items-center">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={it.onPress}
                  disabled={loading}
                >
                  <Image
                    source={it.img}
                    style={{
                      width: iconSize,
                      height: iconSize,
                      opacity: loading ? 0.6 : 1,
                    }}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
                <AppText variant="M500" className="mt-2" style={{ color: isDark ? colors.gr : colors.wt }}>
                  {it.label}
                </AppText>
              </View>
            ))}
          </View>

          {/*<AppText variant="S400" className="text-wt/75 text-center mt-4" style={{ paddingHorizontal: 8 }}>*/}
          {/*  가입 시 프라이데이의{" "}*/}
          {/*  <AppText*/}
          {/*      variant="S400"*/}
          {/*      style={{*/}
          {/*        textDecorationLine: "underline",*/}
          {/*        textDecorationColor: "rgba(250,250,250,0.75)",*/}
          {/*      }}*/}
          {/*  >*/}
          {/*    이용 약관*/}
          {/*  </AppText>*/}
          {/*  과{" "}*/}
          {/*  <AppText*/}
          {/*      variant="S400"*/}
          {/*      style={{*/}
          {/*        textDecorationLine: "underline",*/}
          {/*        textDecorationColor: "rgba(250,250,250,0.75)",*/}
          {/*      }}*/}
          {/*  >*/}
          {/*    개인정보 이용*/}
          {/*  </AppText>*/}
          {/*  에 동의하게 돼요*/}
          {/*</AppText>*/}
        </View>
      </View>
    </SafeAreaView>
  );
}
