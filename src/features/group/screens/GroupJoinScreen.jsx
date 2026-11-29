import { useThemeColors } from "../../../shared/styles/theme";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  InteractionManager,
  Keyboard,
  Platform,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, usePreventRemove, useRoute } from "@react-navigation/native";
import LottieView from "lottie-react-native";

import AppText from "../../../shared/components/AppText";
import PageHeader from "../../../shared/components/PageHeader";
import SpeechBubble from "../components/SpeechBubble";
import ClearIcon from "../../../shared/assets/svg/Clear.svg";
import { useModalStore } from "../../../shared/stores/modal/modalStore";
import { groupApi } from "../api/groupApi";
import colors from "../../../shared/styles/colors";
import characterLottie from "../assets/lottie/character.json";
import { GROUP_CODE_LENGTH, normalizeGroupCode } from "../lib/groupInviteLink";

export default function GroupJoinScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation();
  const route = useRoute();
  const { width } = useWindowDimensions();
  const openModal = useModalStore((s) => s.open);

  // 초대 링크로 들어오면 코드가 채워진 채로 열린다.
  const linkedCode = route.params?.code;
  // 같은 링크를 다시 눌러도 코드를 다시 채우도록, 링크를 받을 때마다 바뀌는 값.
  const linkReceivedAt = route.params?.linkReceivedAt;

  const [draft, setDraft] = useState(() => normalizeGroupCode(linkedCode));
  const [codeError, setCodeError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // 이 화면이 이미 열려 있을 때 초대 링크를 누르면 params 만 바뀐다.
  useEffect(() => {
    if (!linkedCode) return;
    setDraft(normalizeGroupCode(linkedCode));
    setCodeError(null);
  }, [linkedCode, linkReceivedAt]);

  // usePreventRemove 는 첫 인자를 useEffect deps 로 씀 → state 로 관리해야 재등록됨
  const [skipQuitConfirm, setSkipQuitConfirm] = useState(false);

  const isValidForButton = draft.length === GROUP_CODE_LENGTH;
  const isError = !!codeError;

  const errorMessage = useMemo(() => {
    if (codeError === "notFound") return "존재하지 않는 그룹코드예요";
    if (codeError === "already") return "이미 참여한 그룹이에요";
    if (codeError === "full") return "인원이 꽉 찬 그룹이에요";
    if (codeError === "network") return "잠시 후 다시 시도해주세요";
    return "";
  }, [codeError]);

  const onChangeCode = (text) => {
    setDraft(normalizeGroupCode(text));
    if (codeError) setCodeError(null);
  };

  const onClear = () => {
    setDraft("");
    if (codeError) setCodeError(null);
  };

  const onSubmit = async () => {
    if (submittingRef.current) return;
    if (!isValidForButton) return;

    submittingRef.current = true;
    try {
      setIsSubmitting(true);
      const group = await groupApi.getInvite(draft);
      if (group.alreadyJoined) return setCodeError("already");
      if (group.full) return setCodeError("full");
      setSkipQuitConfirm(true);
      setTimeout(() => {
        navigation.replace("GroupCategorySelect", {
          mode: "join",
          groupCode: draft,
          groupId: group.groupId,
          groupName: group.name,
        });
      }, 0);
    } catch (e) {
      setCodeError(e.response?.status === 404 ? "notFound" : "network");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // 뒤로가기 확인 모달
  // 키보드 dismiss 후 애니메이션 끝날 때까지 대기 → 모달 오픈 (로티 찌부 방지)
  const openQuitConfirm = (proceedBack) => {
    Keyboard.dismiss();
    InteractionManager.runAfterInteractions(() => {
      openModal({
        title: "확인",
        description: "아직 그룹에 가입하지 못했어요!\n그룹 가입을 그만둘까요?",
        showClose: true,
        closeOnBackdrop: true,
        buttons: [
          {
            label: "아니요, 가입을 계속할래요",
            variant: "primary",
          },
          {
            label: "가입을 그만둘래요",
            variant: "outline",
            onPress: () => proceedBack(),
          },
        ],
      });
    });
  };

  const handleBackPress = () => {
    navigation.goBack();
  };

  // native-stack 호환 back 인터셉트 (usePreventRemove)
  usePreventRemove(!skipQuitConfirm, ({ data }) => {
    openQuitConfirm(() => {
      setSkipQuitConfirm(true);
      navigation.dispatch(data.action);
    });
  });

  const containerWidth = Math.min(width - 40, 520);
  const errorWidth = Math.min(Math.max(180, containerWidth * 0.55), 280);
  const LOTTIE_SIZE = 160;

  return (
    <SafeAreaView className="flex-1 bg-wt" edges={["top"]}>
      <PageHeader
        title="그룹 참여하기"
        showBackButton
        onBackPress={handleBackPress}
      />

      <View className="flex-1 px-5" style={{ paddingTop: 4 }}>
        {/* 말풍선 + 캐릭터 */}
        <View style={{ alignItems: "center" }}>
          <SpeechBubble>
            <AppText
              variant="M500"
              className="text-gr900"
              style={{ textAlign: "center", lineHeight: 18 }}
            >
              이제 다 왔어요!
            </AppText>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "center",
                marginTop: 2,
              }}
            >
              <AppText
                variant="M600"
                style={{ color: colors.or, lineHeight: 18 }}
              >
                그룹 코드
              </AppText>
              <AppText
                variant="M500"
                className="text-gr900"
                style={{ lineHeight: 18 }}
              >
                를 입력해 주세요.
              </AppText>
            </View>
          </SpeechBubble>

          <View
            style={{
              width: LOTTIE_SIZE,
              height: LOTTIE_SIZE,
              marginTop: -20,
              overflow: "hidden",
            }}
          >
            <LottieView
              source={characterLottie}
              autoPlay
              loop
              resizeMode="contain"
              cacheComposition
              renderMode="HARDWARE"
              style={{ width: LOTTIE_SIZE, height: LOTTIE_SIZE }}
            />
          </View>
        </View>

        {/* 입력 섹션: 라벨 + 인풋. flex column + gap 8 */}
        <View
          style={{
            width: containerWidth,
            alignSelf: "center",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "flex-start",
            gap: 8,
            marginTop: 16,
          }}
        >
          {/* 라벨 */}
          <AppText variant="M500" className="text-gr500">
            그룹 코드는...
          </AppText>

          <View
            style={{
              width: "100%",
              height: 48,
              backgroundColor: colors.wt,
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 0,
              borderWidth: 1,
              borderColor: isError ? colors.or : colors.gr100,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <TextInput
              value={draft}
              onChangeText={onChangeCode}
              placeholder={`그룹 코드 ${GROUP_CODE_LENGTH}자를 입력해 주세요`}
              placeholderTextColor={colors.gr500}
              maxLength={GROUP_CODE_LENGTH}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={onSubmit}
              style={{
                flex: 1,
                fontFamily: "Pretendard-Medium",
                fontSize: 14,
                color: colors.bk,
                paddingVertical: 0,
                paddingHorizontal: 0,
                ...(Platform.OS === "android"
                  ? { includeFontPadding: false }
                  : null),
              }}
            />

            {!!draft?.length && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onClear}
                hitSlop={8}
                style={{ marginLeft: 8, padding: 2 }}
              >
                <ClearIcon width={16} height={16} color={colors.gr300} />
              </TouchableOpacity>
            )}
          </View>

          {/* 에러 슬롯 - 항상 렌더해서 공간 예약 (에러 안뜰 땐 투명) */}
          <AppText
            variant="S400"
            className={isError ? "text-red-500" : ""}
            style={!isError ? { opacity: 0 } : undefined}
          >
            {errorMessage || " "}
          </AppText>
        </View>

        {/* 다음으로 버튼 */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onSubmit}
          disabled={!isValidForButton || isSubmitting}
          style={{
            width: containerWidth,
            alignSelf: "center",
            marginTop: 20,
            height: 48,
            paddingVertical: 12,
            paddingHorizontal: 0,
            borderRadius: 16,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 10,
            backgroundColor:
              isValidForButton && !isSubmitting ? colors.or : colors.gr200,
          }}
        >
          <AppText
            variant="L600"
            className={
              isValidForButton && !isSubmitting ? "text-wt" : "text-gr300"
            }
          >
            다음으로
          </AppText>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
