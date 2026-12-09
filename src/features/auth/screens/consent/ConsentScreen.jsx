import Svg, { Path } from "react-native-svg";
import useAuthTheme from "../../hooks/useAuthTheme";
import { StatusBar } from "react-native";
import React, {useCallback, useEffect, useMemo, useState} from "react";
import {Pressable, ScrollView, TouchableOpacity, View} from "react-native";
import {SafeAreaView, useSafeAreaInsets} from "react-native-safe-area-context";
import {useNavigation, useRoute} from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import NamingArrow from "../../assets/svg/naming-arrow.svg";
import AppText from "../../../../shared/components/AppText";
import {deleteTokens} from "../../../../shared/lib/storage/tokenStorage";

import CheckOn from "../../assets/svg/checkbox-on.svg";
import CheckOff from "../../assets/svg/checkbox-off.svg";

import {useCreateConsentMutation} from "../../queries/consent/useCreateConsentMutation";
import {
  STEP_KEY,
  ONBOARDING_STEP,
} from "../../../../shared/constants/onboardingStep";
import {TERMS_DATA} from "../../../../shared/constants/terms";

// 체크 버튼
function CheckIcon({checked}) {
  const { isDark, colors } = useAuthTheme();
  if (isDark) return (
    <View style={{ width: 20, height: 20, margin: 2, borderRadius: 5, backgroundColor: checked ? colors.text : colors.gr200, alignItems: "center", justifyContent: "center" }}>
      {checked && <Svg width={14} height={14} viewBox="0 0 14 14"><Path d="M3 7 L6 10 L11 4" fill="none" stroke={colors.gr} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>}
    </View>
  );
  return checked ? (
    <CheckOn width={24} height={24} />
  ) : (
    <CheckOff width={24} height={24} />
  );
}

// 버튼 + 라벨
function CheckRow({checked, onPress, label}) {
  const { colors } = useAuthTheme();
  return (
    <Pressable onPress={onPress} className="flex-row items-center">
      <CheckIcon checked={checked} />
      <AppText variant="XL500" className="ml-3 text-bk" style={{ color: colors.bk }}>
        {label}
      </AppText>
    </Pressable>
  );
}

// 동의 컴포넌트
function TermsBox({title, body}) {
  const { colors } = useAuthTheme();
  return (
    <View>
      <AppText variant="M500" className="text-gr500 mb-2" style={{ color: colors.gr500 }}>
        {title}
      </AppText>

      <View className="relative rounded-2xl" style={{ backgroundColor: colors.gr }}>
        <ScrollView
          className="px-4 py-4"
          contentContainerStyle={{paddingBottom: 24}}
          style={{height: 120}}
          showsVerticalScrollIndicator={false}
        >
          <AppText variant="L400" className="text-bk leading-[1.5]" style={{ color: colors.bk }}>
            {body}
          </AppText>
        </ScrollView>
      </View>
    </View>
  );
}

export default function ConsentScreen() {
  const { isDark, colors } = useAuthTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();

  const isNewUser = route?.params?.isNewUser ?? false;

  const [agreeAll, setAgreeAll] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreeMarketing, setAgreeMarketing] = useState(false);

  const canNext = agreeTerms && agreePrivacy;

  useEffect(() => {
    AsyncStorage.setItem(STEP_KEY, ONBOARDING_STEP.NEEDS_AGREEMENT);
  }, []);

  const goBackToAuth = useCallback(async () => {
    if (isNewUser) await deleteTokens();
    await AsyncStorage.removeItem(STEP_KEY);

    const rootNav = navigation.getParent("root") ?? navigation.getParent();
    rootNav?.reset({index: 0, routes: [{name: "Auth"}]});
  }, [navigation, isNewUser]);

  const toggleAll = useCallback(() => {
    const next = !agreeAll;
    setAgreeAll(next);
    setAgreeTerms(next);
    setAgreePrivacy(next);
    setAgreeMarketing(next);
  }, [agreeAll]);

  useEffect(() => {
    const nextAll = agreeTerms && agreePrivacy && agreeMarketing;
    if (agreeAll !== nextAll) setAgreeAll(nextAll);
  }, [agreeTerms, agreePrivacy, agreeMarketing, agreeAll]);

  const termsText = useMemo(
    () => TERMS_DATA.find((v) => v.key === "service")?.content ?? "",
    [],
  );

  const privacyText = useMemo(
    () => TERMS_DATA.find((v) => v.key === "privacy")?.content ?? "",
    [],
  );

  const {mutateAsync: setConsent, isPending: isSubmitting} =
    useCreateConsentMutation();

  const onNext = useCallback(async () => {
    await setConsent({
      termsRequired: agreeTerms,
      privacyRequired: agreePrivacy,
      marketingOptional: agreeMarketing,
    });

    await AsyncStorage.setItem(STEP_KEY, ONBOARDING_STEP.NEEDS_NICKNAME);

    navigation.navigate("Naming", {
      isNewUser,
      consent: {agreeTerms, agreePrivacy, agreeMarketing},
    });
  }, [
    setConsent,
    agreeTerms,
    agreePrivacy,
    agreeMarketing,
    navigation,
    isNewUser,
  ]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.wt }}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.wt} />
      <View className="px-5 pt-4">
        <TouchableOpacity
          activeOpacity={0.5}
          onPress={goBackToAuth}
          className="flex-row items-center gap-2 self-start"
        >
          <NamingArrow color={colors.bk} />
          <AppText variant="H3" className="text-bk" style={{ color: colors.bk }}>
            가입하기
          </AppText>
        </TouchableOpacity>
      </View>

      {/* 본문 스크롤 */}
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 0,
          paddingBottom: 16 + 56 + 16 + (insets.bottom || 0),
        }}
      >
        <View className="mt-6">
          <AppText variant="H2" className="text-bk leading-8" style={{ color: colors.bk }}>
            FryDay와 바삭한 하루를 시작하기 위해{"\n"}이용 약관 동의가 필요해요
          </AppText>
        </View>

        <View className="mt-4">
          <CheckRow checked={agreeAll} onPress={toggleAll} label="전체 동의" />
        </View>

        <View className="mt-4 gap-2">
          <TermsBox title="이용 약관 (필수)" body={termsText} />
          <CheckRow
            checked={agreeTerms}
            onPress={() => setAgreeTerms((v) => !v)}
            label="이용 약관 동의"
          />
        </View>

        <View className="mt-4 gap-2">
          <TermsBox
            title="개인정보 수집 및 이용 정책 (필수)"
            body={privacyText}
          />
          <CheckRow
            checked={agreePrivacy}
            onPress={() => setAgreePrivacy((v) => !v)}
            label="개인정보 수집 및 이용 동의"
          />
        </View>

        <View className="mt-4 gap-2">
          <AppText variant="M500" className="text-gr500" style={{ color: colors.gr500 }}>
            마케팅 정보 수신 동의 (선택)
          </AppText>
          <CheckRow
            checked={agreeMarketing}
            onPress={() => setAgreeMarketing((v) => !v)}
            label="마케팅 정보 수신 동의"
          />
        </View>
      </ScrollView>

      {/* 하단 고정 버튼 */}
      <View
        className="px-5"
        style={{
          paddingTop: 12,
          // paddingBottom: (insets.bottom || 0) + 12,
          paddingVertical: 12,
        }}
      >
        <Pressable
          disabled={!canNext || isSubmitting}
          onPress={onNext}
          style={{ backgroundColor: canNext && !isSubmitting ? colors.bk : colors.gr200 }}
          className={`h-14 rounded-2xl items-center justify-center ${
            canNext && !isSubmitting ? "bg-bk" : "bg-gr200"
          }`}
        >
          <AppText
            variant="L600"
            style={{ color: canNext && !isSubmitting ? colors.wt : colors.gr300 }}
            className={canNext && !isSubmitting ? "text-wt" : "text-gr300"}
          >
            다음으로
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
