import { useAppColorScheme as useColorScheme } from "../../../../shared/styles/themePreference";
import { useThemeColors } from "../../../../shared/styles/theme";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {TextInput, Image, TouchableOpacity, View, KeyboardAvoidingView, Keyboard, useWindowDimensions, Platform, ScrollView} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppText from "../../../../shared/components/AppText";
import MyPageHeader from "../../components/MypageHeader";
import MyPageMenu from "../../components/MypageMenu";
import EditIcon from "../../assets/svg/Edit.svg";
import CheckIcon from "../../assets/svg/Check.svg";
import ErrorIcon from "../../assets/svg/Error.svg";

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

import { nicknameApi } from "../../../auth/queries/nickname/nicknameApi";
import colors from "../../../../shared/styles/colors";
import { updateMyNickname } from "../../api/profileApi";

import ConfirmModal from "../../components/ConfirmModal";
import { useAccountActions } from "../../hook/useAccountActions";

const HAS_KOREAN_JAMO = /[\u3131-\u318E\u1100-\u11FF\uA960-\uA97F\uD7B0-\uD7FF]/;
const FINAL_ALLOWED_REGEX = /^[가-힣a-zA-Z0-9]+$/;
const NICKNAME_MAX = 10;
import LottieView from "lottie-react-native";

export default function EditProfile({ navigation }) {
  const colors = useThemeColors();
  const isDark = useColorScheme() === "dark";
    const { width, height } = useWindowDimensions();
    const { logout, deleteAccount } = useAccountActions(navigation);

    const [nickName, setNickName] = useState("");
    const [draftNickName, setDraftNickName] = useState("");
    const [email, setEmail] = useState("");

    const [isEditing, setIsEditing] = useState(false);
    const [modalType, setModalType] = useState(null);
    const [nicknameError, setNicknameError] = useState(null);

    const inputRef = useRef(null);
    const submittingRef = useRef(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const safeNick = (nickName ?? "").trim();
    const safeDraft = draftNickName ?? "";
    const trimmed = safeDraft.trim();

    const isChanged = trimmed && trimmed !== safeNick;
    const isNeutral = !isChanged || trimmed.length < 2;
    const isError = !isNeutral && !!nicknameError;
    const isValid = !isNeutral && !nicknameError
        && trimmed.length <= NICKNAME_MAX && FINAL_ALLOWED_REGEX.test(trimmed);

    const containerWidth = Math.min(width - 40, 520);
    const errorWidth = Math.min(Math.max(180, containerWidth * 0.55), 280);
    const contentPaddingBottom = Math.max(24, Math.min(48, height * 0.04));

    const [isDeleting, setIsDeleting] = useState(false);

    const errorMessage = useMemo(() => {
        if (nicknameError === "duplicate") return "이미 사용중인 닉네임이에요";
        if (nicknameError === "tooLong" || nicknameError === "invalid")
            return "닉네임은 한/영문/숫자 10자까지 입력 가능해요";
        if (nicknameError === "network") return "잠시 후 다시 시도해주세요.";
        return "";
    }, [nicknameError]);

    useEffect(() => {
        let alive = true;
        (async () => {
            const [aNick, sNick, aEmail, sEmail] = await Promise.all([
                AsyncStorage.getItem("nickname"),
                SecureStore.getItemAsync("nickname"),
                AsyncStorage.getItem("email"),
                SecureStore.getItemAsync("email"),
            ]);
            if (!alive) return;
            const savedNick = (aNick ?? sNick ?? "").trim();
            if (savedNick) {
                setNickName(savedNick);
                setDraftNickName(savedNick);
            }

            const savedEmail = (aEmail ?? sEmail ?? "").trim();
            if (savedEmail) {
                setEmail(savedEmail);
            }
        })();
        return () => {
            alive = false;
        };
    }, []);

    const startEdit = () => {
        setDraftNickName(safeNick);
        setNicknameError(null);
        setIsEditing(true);
        requestAnimationFrame(() => inputRef.current?.focus?.());
    };

    const onChangeNickname = (text) => {
        const raw = text ?? "";

        // 한글 완성형 + 자모 + 영문 + 숫자 + 공백 허용
      const filtered = raw.replace(
        /[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9\sㆍᆢ]/g,
        ""
      );

        const limited = filtered.slice(0, NICKNAME_MAX);

        setDraftNickName(limited);

        if (nicknameError) setNicknameError(null);
    };

    const finishEdit = async () => {
        if (submittingRef.current) return;
        const v = (draftNickName ?? "").trim();

        if (v.length > NICKNAME_MAX) {
            setNicknameError("tooLong");
            return;
        }

        if (HAS_KOREAN_JAMO.test(v)) return setNicknameError("invalid");
        if (!v || v === safeNick || v.length < 2) {
            setDraftNickName(safeNick);
            setNicknameError(null);
            setIsEditing(false);
            Keyboard.dismiss();
            return;
        }
        if (v.length > NICKNAME_MAX) return setNicknameError("tooLong");
        if (!FINAL_ALLOWED_REGEX.test(v)) return setNicknameError("invalid");

        submittingRef.current = true;
        setIsSubmitting(true);
        try {
            const res = await nicknameApi.checkNickname({ nickname: v });
            const available = res?.available ?? res?.data?.available;
            if (available === false) return setNicknameError("duplicate");
            if (available == null) return setNicknameError("network");
            await updateMyNickname(v, { skipErrorToast: true });
            await Promise.allSettled([
                AsyncStorage.setItem("nickname", v),
                SecureStore.setItemAsync("nickname", v),
            ]);
            setNickName(v);
            setDraftNickName(v);
            setNicknameError(null);
            setIsEditing(false);
            Keyboard.dismiss();
        } catch {
            setNicknameError("network");
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    const onConfirmDelete = async () => {
        if (isDeleting) return;
        setModalType(null);
        setIsDeleting(true);

        try {
            await deleteAccount();
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <SafeAreaView className="bg-gr flex-1" edges={["top", "bottom"]}>
            <MyPageHeader showBackButton title="계정 설정" />

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingBottom: contentPaddingBottom, width: "100%", maxWidth: 560, alignSelf: "center" }}
                >
                    <View className="gap-8">
                        <View className="px-5 gap-2">
                            <View className="flex-row justify-between items-start" style={{ flexWrap: "wrap", gap: 8 }}>
                                <AppText variant="M500" className="text-gr500">
                                    사용자 정보
                                </AppText>
                                <View style={{ width: errorWidth, maxWidth: "100%", flexShrink: 1, marginLeft: "auto", alignItems: "flex-end" }}>
                                    {isEditing && isError ? (
                                        <AppText
                                            variant="S400"
                                            className="text-red-500"
                                            numberOfLines={2}
                                            ellipsizeMode="tail"
                                            style={{ textAlign: "right" }}
                                        >
                                            {errorMessage}
                                        </AppText>
                                    ) : null}
                                </View>
                            </View>

                            <View
                                className="bg-wt rounded-xl px-5 py-4 self-center"
                                style={{
                                    width: containerWidth,
                                    borderWidth: 1,
                                    borderColor: isEditing && isError ? "#F97316" : "transparent",
                                }}
                            >
                                {isEditing ? (
                                    <View className="flex-row justify-between items-center mb-3">
                                        <TextInput
                                            ref={inputRef}
                                            value={safeDraft}
                                            onChangeText={onChangeNickname}
                                            maxLength={NICKNAME_MAX + 1}
                                            autoFocus
                                            editable={!isSubmitting}
                                            returnKeyType="done"
                                            submitBehavior="submit"
                                            onSubmitEditing={finishEdit}
                                            className="text-[16px] text-bk flex-1"
                                            style={{
                                                minHeight: 22,
                                                paddingVertical: 0,
                                                paddingHorizontal: 0,
                                                textAlignVertical: "center",
                                                fontWeight: "500",
                                                ...(Platform.OS === "android"
                                                    ? { includeFontPadding: false }
                                                    : null),
                                            }}
                                        />

                                        {isError ? (
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                hitSlop={10}
                                                onPress={() => {
                                                    setDraftNickName(safeNick);
                                                    setNicknameError(null);
                                                    inputRef.current?.focus?.();
                                                }}
                                            >
                                                <ErrorIcon width={24} height={24} />
                                            </TouchableOpacity>
                                        ) : null}

                                        {isValid ? (
                                            <TouchableOpacity
                                                activeOpacity={0.5}
                                                onPress={finishEdit}
                                                disabled={isSubmitting}
                                                style={{ marginLeft: 10 }}
                                            >
                                                <CheckIcon width={24} height={24} />
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                ) : (
                                    <View className="flex-row justify-between items-center mb-3">
                                        <View className="flex-1 pr-2">
                                            <AppText
                                                variant="XL500"
                                                className="text-bk"
                                                numberOfLines={1}
                                                ellipsizeMode="tail"
                                            >
                                                {nickName} 님
                                            </AppText>
                                        </View>
                                        <TouchableOpacity activeOpacity={0.5} onPress={startEdit}>
                                            <EditIcon width={20} height={20} />
                                        </TouchableOpacity>
                                    </View>
                                )}

                                <View className="h-[1px] bg-gr100" />

                                <View className="gap-1 mt-3">
                                    <View className="flex-row gap-1 flex-wrap">
                                        <AppText variant="M400" className="text-bk50">
                                            가입 메일
                                        </AppText>
                                        <AppText variant="M400" className="text-bk75">
                                            {email}
                                        </AppText>
                                    </View>
                                </View>
                            </View>
                        </View>

                        <View className="px-5">
                            <View className="bg-wt rounded-xl px-5">
                                <MyPageMenu menuTitle="로그아웃" onPress={() => setModalType("logout")} />
                                <View className="h-[1px] bg-gr100" />
                                <MyPageMenu menuTitle="계정 삭제" onPress={() => setModalType("delete")} />
                            </View>
                        </View>
                    </View>
                </ScrollView>
                {isEditing ? (
                    <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 }}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            activeOpacity={0.8}
                            onPress={finishEdit}
                            disabled={!isValid || isSubmitting}
                            style={{
                                width: containerWidth,
                                alignSelf: "center",
                                height: 48,
                                borderRadius: 16,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: isValid && !isSubmitting ? colors.or : colors.gr200,
                            }}
                        >
                            <AppText
                                variant="L600"
                                style={{ color: isValid && !isSubmitting ? colors.wt : colors.gr300 }}
                            >
                                수정하기
                            </AppText>
                        </TouchableOpacity>
                    </View>
                ) : null}
            </KeyboardAvoidingView>

            <ConfirmModal
                visible={modalType === "logout"}
                onClose={() => setModalType(null)}
                message="FryDay에서 로그아웃하시겠어요?"
                primaryText="네, 로그아웃 할래요"
                onPrimary={logout}
                containerWidth={containerWidth}
            />

            <ConfirmModal
                visible={modalType === "delete"}
                onClose={() => setModalType(null)}
                message={
                    "계정 삭제 시 모든 데이터가 삭제돼요.\n" +
                    "재가입은 7일 이후에 가능하며,\n" +
                    "재가입 시에도 삭제된 데이터는 복구되지 않아요!\n" +
                    "정말 계정을 삭제하시겠어요?"
                }
                secondaryText="아니요, 계속 튀길래요!"
                primaryText="네, 삭제할래요"
                onSecondary={() => setModalType(null)}
                onPrimary={onConfirmDelete}
                containerWidth={containerWidth}
            />
            {isDeleting ? (
                <View
                    style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(0,0,0,0.35)",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 9999,
                    }}
                    pointerEvents="auto"
                >
                    {isDark ? (
                        <Image
                            source={require("../../../../shared/assets/png/Loading_dark.png")}
                            resizeMode="contain"
                            style={{ width: 220, height: 220 }}
                        />
                    ) : (
                    <LottieView
                        source={require("../../assets/lottie/loading.json")}
                        autoPlay
                        loop
                        style={{ width: "100%", height: "100%" }}
                    />
                    )}
                </View>

            ) : null}

        </SafeAreaView>
    );
}
