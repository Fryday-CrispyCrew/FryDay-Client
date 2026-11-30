import { vars } from "nativewind";
import { useThemeColors, themeVariables } from "../../../../shared/styles/theme";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Pressable,
  TouchableOpacity,
  Keyboard,
  Platform,
  StyleSheet,
} from "react-native";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useShallow } from "zustand/react/shallow";

import Banner from "../../../../shared/components/Banner";
import { toast } from "../../../../shared/components/toast/CenterToast";

import MemoIcon from "../../assets/svg/todoEditorSheet/memo.svg";
import AlarmIcon from "../../assets/svg/todoEditorSheet/alarm.svg";
import RepeatIcon from "../../assets/svg/todoEditorSheet/repeat.svg";
import SelectDateIcon from "../../assets/svg/todoEditorSheet/calendarSelect.svg";

import { useRepeatEditorStore } from "../../stores/repeatEditorStore";

import RepeatSettingsSection from "../RepeatSettingsSection/RepeatSettingsSection";

import CategorySelector from "./components/CategorySelector";
import EditTodoSection from "./EditTodoSection";
import AlarmPanel from "./panels/AlarmPanel";

import { useTodoDetailQuery } from "../../queries/sheet/useTodoDetailQuery";
import { useUpdateTodoCategoryMutation } from "../../queries/sheet/content/useUpdateTodoCategoryMutation";
import { useUpdateTodoDescriptionMutation } from "../../queries/sheet/content/useUpdateTodoDescriptionMutation";
import { useUpdateTodoMemoMutation } from "../../queries/sheet/content/useUpdateTodoMemoMutation";
import { useSetTodoAlarmMutation } from "../../queries/sheet/alarm/useSetTodoAlarmMutation";
import { useDeleteTodoAlarmMutation } from "../../queries/sheet/alarm/useDeleteTodoAlarmMutation";
import { useCreateTodoRecurrenceMutation } from "../../queries/sheet/repeat/useCreateTodoRecurrenceMutation";
import { useUpdateTodoInstanceMutation } from "../../queries/sheet/repeat/useUpdateTodoInstanceMutation";
import { useUpdateTodoDateMutation } from "../../queries/sheet/date/useUpdateTodoDateMutation";

import useTodoEditorFocus from "./hooks/useTodoEditorFocus";
import useTodoEditorKeyboard from "./hooks/useTodoEditorKeyboard";
import useTodoEditorAppState from "./hooks/useTodoEditorAppState";
import useTodoEditorPanels from "./hooks/useTodoEditorPanels";
import useTodoEditorDate from "./hooks/useTodoEditorDate";
import SelectDatePanel from "./components/SelectDatePanel";

const API_TO_WEEKDAY = {
  MONDAY: "mon",
  TUESDAY: "tue",
  WEDNESDAY: "wed",
  THURSDAY: "thu",
  FRIDAY: "fri",
  SATURDAY: "sat",
  SUNDAY: "sun",
}

const WEEKDAY_TO_API = {
  mon: "MONDAY",
  tue: "TUESDAY",
  wed: "WEDNESDAY",
  thu: "THURSDAY",
  fri: "FRIDAY",
  sat: "SATURDAY",
  sun: "SUNDAY",
};

const recurrenceTypeToCycle = (type) => {
  switch (type) {
    case "DAILY":
      return "daily";
    case "WEEKLY":
      return "weekly";
    case "MONTHLY":
      return "monthly";
    case "YEARLY":
      return "yearly";
    default:
      return "unset";
  }
};

const ymdToDate = (ymd) => {
  if (!ymd) return null;
  const [y, m, d] = String(ymd).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

const hhmmssToHHmm = (t) => {
  if (!t) return null;
  return String(t).slice(0, 5);
};

const parseFrequencyValues = ({ type, frequencyValues }) => {
  const raw = (frequencyValues ?? "").trim();
  if (!raw) {
    return { weekdays: [], monthDays: [], yearMonths: [], yearDays: [] };
  }

  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (type === "WEEKLY") {
    const weekdays = parts.map((p) => API_TO_WEEKDAY[p]).filter(Boolean);
    return { weekdays, monthDays: [], yearMonths: [], yearDays: [] };
  }

  if (type === "MONTHLY") {
    const monthDays = parts
      .map((p) => Number(p))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 31);

    return { weekdays: [], monthDays, yearMonths: [], yearDays: [] };
  }

  if (type === "YEARLY") {
    const months = [];
    const days = [];

    parts.forEach((p) => {
      const [mm, dd] = p.split("-").map((x) => Number(x));
      if (Number.isFinite(mm) && mm >= 1 && mm <= 12) months.push(mm);
      if (Number.isFinite(dd) && dd >= 1 && dd <= 31) days.push(dd);
    });

    return {
      weekdays: [],
      monthDays: [],
      yearMonths: Array.from(new Set(months)),
      yearDays: Array.from(new Set(days)),
    };
  }

  return { weekdays: [], monthDays: [], yearMonths: [], yearDays: [] };
};

const mapRecurrenceToRepeatStore = (recurrence, alarmSource = null) => {
  if (!recurrence) return null;

  const type = recurrence?.type ?? null;
  const cycle = recurrenceTypeToCycle(type);

  const repeatStartDate = ymdToDate(recurrence?.startDate);
  const endDate = recurrence?.endDate ?? null;
  const repeatEndType = endDate ? "date" : "none";
  const repeatEndDate = endDate ? ymdToDate(endDate) : null;

  const freqParsed = parseFrequencyValues({
    type,
    frequencyValues: recurrence?.frequencyValues,
  });

  const nt = recurrence?.notificationTime ?? null;

  // 정책 4.2.2 / FE 요청 3:
  // 개별 알림 적용된 instance (alarmSource === "OVERRIDE" 또는 "NONE") 는
  // 반복 알림 영역을 '미설정' 으로 표시. Master 자체는 유지되지만 이 회차에는 안 씀.
  const isIndividualAlarmInstance =
    alarmSource === "OVERRIDE" || alarmSource === "NONE";

  let repeatAlarm = "unset";
  let repeatAlarmTime = null;

  if (nt && !isIndividualAlarmInstance) {
    if (nt === "09:00:00") {
      repeatAlarm = "morning9";
    } else {
      repeatAlarm = "custom";
      repeatAlarmTime = hhmmssToHHmm(nt);
    }
  }

  return {
    repeatStartDate,
    repeatEndType,
    repeatEndDate,
    repeatCycle: cycle,
    repeatWeekdays: freqParsed.weekdays,
    repeatMonthDays: freqParsed.monthDays,
    repeatYearMonths: freqParsed.yearMonths,
    repeatYearDays: freqParsed.yearDays,
    repeatAlarm,
    repeatAlarmTime,
  };
};

const normalizeMemo = (m) => (m ?? "").trim();
const normalizeDesc = (d) => (d ?? "").trim();

const toYYYYMMDD = (v) => {
  if (!v) return null;

  if (v instanceof Date) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, "0");
    const d = String(v.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return String(v).slice(0, 10);
};

const normalizeHHmm = (timeStr) => {
  if (!timeStr) return null;
  const parts = String(timeStr).split(":");
  if (parts.length < 2) return null;
  const hh = parts[0].trim().padStart(2, "0");
  const mm = parts[1].trim().padStart(2, "0");
  return `${hh}:${mm}`;
};

const toHHmmss = (timeStr) => {
  const hhmm = normalizeHHmm(timeStr);
  if (!hhmm) return null;
  return `${hhmm}:00`;
};

const buildNotifyAt = ({ dateStr, timeStr }) => {
  if (!dateStr) return null;
  const hhmm = normalizeHHmm(timeStr);
  if (!hhmm) return null;
  return `${dateStr}T${hhmm}:00`;
};

const buildCreateRecurrencePayload = (draft, { alarmTimeHHmm } = {}) => {
  if (!draft) return null;
  if (!draft.repeatCycle || draft.repeatCycle === "unset") return null;

  const type = String(draft.repeatCycle).toUpperCase();
  const startDate = toYYYYMMDD(draft.repeatStartDate);
  const endDate =
    draft.repeatEndType === "date" ? toYYYYMMDD(draft.repeatEndDate) : null;

  let frequencyValues = null;

  if (draft.repeatCycle === "weekly") {
    frequencyValues = (draft.repeatWeekdays ?? [])
      .map((k) => WEEKDAY_TO_API[k])
      .filter(Boolean);
  }

  if (draft.repeatCycle === "monthly") {
    frequencyValues = (draft.repeatMonthDays ?? [])
      .map((n) => String(Number(n)))
      .filter((s) => s !== "NaN");
  }

  if (draft.repeatCycle === "yearly") {
    const months = (draft.repeatYearMonths ?? []).map((n) => Number(n));
    const days = (draft.repeatYearDays ?? []).map((n) => Number(n));

    const out = [];
    months.forEach((m) => {
      days.forEach((d) => {
        if (!Number.isFinite(m) || !Number.isFinite(d)) return;
        out.push(`${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
      });
    });
    frequencyValues = out;
  }

  let notificationTime = null;
  if (draft.repeatAlarm === "morning9") notificationTime = "09:00:00";
  if (draft.repeatAlarm === "custom")
    notificationTime = toHHmmss(draft.repeatAlarmTime);
  if (draft.repeatAlarm === "sameTime")
    notificationTime = toHHmmss(alarmTimeHHmm);

  return { type, frequencyValues, startDate, endDate, notificationTime };
};

const buildInitialRecurrenceBodyFromDetail = (recurrence) => {
  if (!recurrence) return null;

  const type = recurrence?.type ?? null;
  if (!type) return null;

  const raw = (recurrence?.frequencyValues ?? "").trim();
  const parts = raw
    ? raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return {
    type,
    frequencyValues: type === "DAILY" ? null : parts,
    startDate: recurrence?.startDate ?? null,
    endDate: recurrence?.endDate ?? null,
    notificationTime: recurrence?.notificationTime ?? null,
  };
};

const stableRecurrenceBody = (body) => {
  if (!body) return null;

  const isDaily = body.type === "DAILY";
  const fv = isDaily
    ? null
    : Array.isArray(body.frequencyValues)
      ? [...body.frequencyValues].sort()
      : [];

  return {
    type: body.type ?? null,
    frequencyValues: fv,
    startDate: body.startDate ?? null,
    endDate: body.endDate ?? null,
    notificationTime: body.notificationTime ?? null,
  };
};

const isSameRecurrenceBody = (a, b) =>
  JSON.stringify(stableRecurrenceBody(a)) ===
  JSON.stringify(stableRecurrenceBody(b));

const toHHmm = (notifyAtStr) => {
  if (!notifyAtStr) return null;
  const timePart = String(notifyAtStr).split("T")[1] ?? "";
  const hhmm = timePart.slice(0, 5);
  return hhmm.length === 5 ? hhmm : null;
};

const TodoEditorSheet = React.forwardRef(function TodoEditorSheet(
  {
    mode = "create",
    initialValue = "",
    onSubmit,
    onCloseTogether,
    onCloseAfterSubmit,
    onEditSuccess,
    onDismiss,
    categoryLabel = "카테고리",
    categories = [],
    initialCategoryId = 0,
    todoId = null,
    selectedDate,
  },
  ref,
) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  const isSubmittingRef = useRef(false);
  const sheetReadyTimerRef = useRef(null);
  const hasInitializedMemoRef = useRef(false);

  const [editingText, setEditingText] = useState(initialValue ?? "");
  const [memoText, setMemoText] = useState("");
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [isMemoFocused, setIsMemoFocused] = useState(false);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [draftCategoryId, setDraftCategoryId] = useState(initialCategoryId);
  const [isSheetReady, setIsSheetReady] = useState(false);

  const [alarmDraftDate, setAlarmDraftDate] = useState(new Date());
  const [alarmTime, setAlarmTime] = useState(null);
  const [hasPickedAlarmTime, setHasPickedAlarmTime] = useState(false);
  const [isIosInlineAlarmPickerOpen, setIsIosInlineAlarmPickerOpen] =
    useState(false);

  const isSubmitEnabled = editingText.trim().length > 0;

  const repeatSnapshot = useRepeatEditorStore(
    useShallow((s) => ({
      repeatCycle: s.repeatCycle,
      repeatStartDate: s.repeatStartDate,
      repeatEndType: s.repeatEndType,
      repeatEndDate: s.repeatEndDate,
      repeatAlarm: s.repeatAlarm,
      repeatAlarmTime: s.repeatAlarmTime,
      repeatWeekdays: s.repeatWeekdays,
      repeatMonthDays: s.repeatMonthDays,
      repeatYearMonths: s.repeatYearMonths,
      repeatYearDays: s.repeatYearDays,
      isCancelRecurrence: s.isCancelRecurrence,
    })),
  );

  const isCancelRecurrence = repeatSnapshot.isCancelRecurrence;

  const {
    inputRef,
    memoInputRef,
    focusTitleInput,
    blurMemoOnly,
    blurAllInputs,
  } = useTodoEditorFocus({
    setIsTitleFocused,
    setIsMemoFocused,
  });

  const { isKeyboardVisible } = useTodoEditorKeyboard();

  const { isReturningFromBackgroundRef } = useTodoEditorAppState({
    blurAllInputs,
  });

  const {
    selectedToolKey,
    setSelectedToolKey,
    openRepeatDropdownKey,
    toggleRepeatDropdown,
    isMemoOpen,
    isAlarmOpen,
    isRepeatOpen,
    isSelectDateOpen,
    closePanelAndFocusTitle,
    onSelectTool,
  } = useTodoEditorPanels({
    mode,
    blurMemoOnly,
    focusTitleInput,
    inputRef,
    memoInputRef,
    setIsTitleFocused,
    setIsMemoFocused,
    setIsIosInlineAlarmPickerOpen,
  });

  const {
    todoDate,
    setTodoDate,
    draftTodoDate,
    setDraftTodoDate,
    hasAppliedTodoDate,
    setHasAppliedTodoDate,
    todoMonthCursor,
    setTodoMonthCursor,
    isTodoYearMonthWheelOpen,
    setIsTodoYearMonthWheelOpen,
    todoWheelInitialYear,
    setTodoWheelInitialYear,
    todoWheelInitialMonth,
    setTodoWheelInitialMonth,
    todoMonthGrid,
    today,
    isSameDay,
    addMonths,
    handlePickTodoDateFromCalendar,
    handleApplyTodoDate,
  } = useTodoEditorDate({
    isSelectDateOpen,
    closePanelAndFocusTitle,
    selectedDate,
  });

  const numericTodoId = useMemo(() => {
    const n = Number(todoId);
    return Number.isFinite(n) ? n : null;
  }, [todoId]);

  const {
    data: todoDetail,
    isLoading: isTodoDetailLoading,
    isFetching: isTodoDetailFetching,
  } = useTodoDetailQuery(
    { todoId: numericTodoId },
    { enabled: mode === "edit" && !!numericTodoId },
  );

  // 반복 Master 알림 상속 중 여부 (서버 상세 응답 alarmSource === "INHERIT").
  // 이 상태 instance 에서 새 알림 입력 시 "새 알림 적용하기" 확인 모달 노출 (정책 4.2.2).
  const isInheritingRepeatAlarm = todoDetail?.alarmSource === "INHERIT";

  const { mutateAsync: updateCategory } = useUpdateTodoCategoryMutation();
  const { mutateAsync: updateDescription } = useUpdateTodoDescriptionMutation();
  const { mutateAsync: updateMemo } = useUpdateTodoMemoMutation();
  const { mutateAsync: setAlarm } = useSetTodoAlarmMutation();
  const { mutateAsync: deleteAlarm } = useDeleteTodoAlarmMutation();
  const { mutateAsync: createRecurrence } = useCreateTodoRecurrenceMutation();
  const { mutateAsync: updateTodoInstance } = useUpdateTodoInstanceMutation();
  const { mutateAsync: updateTodoDate } = useUpdateTodoDateMutation();

  const initialRef = useRef({
    description: "",
    categoryId: null,
    memo: "",
    notifyAt: null,
    recurrenceId: null,
    todoId: null,
  });

  const initialRecurrencePayloadRef = useRef(null);

  const EDIT_TOOL_ICONS = [
    { key: "memo", Icon: MemoIcon },
    { key: "alarm", Icon: AlarmIcon },
    { key: "repeat", Icon: RepeatIcon },
    { key: "select", Icon: SelectDateIcon },
  ];

  const resetEditHydrationRefs = useCallback(() => {
    initialRef.current.todoId = null;
    initialRef.current.recurrenceId = null;
    hasInitializedMemoRef.current = false;
    initialRecurrencePayloadRef.current = null;
  }, []);

  useEffect(() => {
    setEditingText(initialValue ?? "");
  }, [initialValue]);

  useEffect(() => {
    setDraftCategoryId(initialCategoryId);
  }, [initialCategoryId]);

  useEffect(() => {
    if (isAlarmOpen) {
      if (!alarmTime) {
        setHasPickedAlarmTime(false);
        setAlarmDraftDate(new Date());
      }
      if (alarmTime) {
        setHasPickedAlarmTime(true);
      }
    }
  }, [isAlarmOpen, alarmTime]);

  useEffect(() => {
    if (!isAlarmOpen) {
      setIsIosInlineAlarmPickerOpen(false);
    }
  }, [isAlarmOpen]);

  useEffect(() => {
    if (mode !== "edit") return;
    if (!numericTodoId) return;
    if (!todoDetail) return;
    if (hasInitializedMemoRef.current) return;

    setMemoText(todoDetail?.memo ?? "");
    hasInitializedMemoRef.current = true;
  }, [mode, numericTodoId, todoDetail]);

  useEffect(() => {
    if (mode !== "edit" || !numericTodoId || !todoDetail) return;

    const currentRecurrenceId = todoDetail?.recurrence?.recurrenceId ?? null;

    if (
      initialRef.current.todoId === numericTodoId &&
      initialRef.current.recurrenceId === currentRecurrenceId
    ) {
      return;
    }

    const description = todoDetail?.description ?? "";
    const categoryId =
      typeof todoDetail?.categoryId === "number" ? todoDetail.categoryId : null;
    const memo = todoDetail?.memo ?? "";

    // FE 요청 3: alarmSource 에 따라 표시할 알림 결정.
    // OVERRIDE → overrideAlarmTime (개별) 사용, NONE → 알림 없음, INHERIT/null → 기존 notifyAt (Master).
    const alarmSource = todoDetail?.alarmSource ?? null;
    let notifyAt = null;
    if (alarmSource === "OVERRIDE") {
      const ovTime = todoDetail?.overrideAlarmTime ?? null;
      const dateOnly = todoDetail?.date ?? null;
      if (ovTime && dateOnly) {
        const hhmm = String(ovTime).slice(0, 5);
        notifyAt = `${dateOnly}T${hhmm}:00`;
      }
    } else if (alarmSource === "NONE") {
      notifyAt = null;
    } else {
      notifyAt = todoDetail?.alarm?.notifyAt ?? null;
    }

    const dateStr = todoDetail?.date ?? null;

    initialRef.current = {
      description,
      categoryId,
      memo,
      notifyAt,
      recurrenceId: currentRecurrenceId,
      todoId: numericTodoId,
    };

    setEditingText(description);
    if (categoryId != null) {
      setDraftCategoryId(categoryId);
    }
    setMemoText(memo);

    if (dateStr) {
      const injectedDate = ymdToDate(dateStr);
      if (injectedDate) {
        setTodoDate(injectedDate);
        setDraftTodoDate(injectedDate);
        setTodoMonthCursor(
          new Date(injectedDate.getFullYear(), injectedDate.getMonth(), 1),
        );
      }
    }

    setHasAppliedTodoDate(false);

    const hhmm = toHHmm(notifyAt);
    setAlarmTime(hhmm);
    setHasPickedAlarmTime(!!hhmm);

    if (hhmm) {
      const [h, m] = hhmm.split(":").map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      setAlarmDraftDate(d);
    }

    const recurrence = todoDetail?.recurrence ?? null;
    const repeatStore = useRepeatEditorStore.getState();

    if (recurrence) {
      const mapped = mapRecurrenceToRepeatStore(recurrence, todoDetail?.alarmSource);
      repeatStore.setRepeatAll(mapped);
      initialRecurrencePayloadRef.current = stableRecurrenceBody(
        buildInitialRecurrenceBodyFromDetail(recurrence),
      );
    } else {
      repeatStore.resetRepeat();
      initialRecurrencePayloadRef.current = null;
    }
  }, [
    mode,
    numericTodoId,
    todoDetail,
    setTodoDate,
    setDraftTodoDate,
    setTodoMonthCursor,
    setHasAppliedTodoDate,
  ]);

  const renderBackdrop = useCallback(
    (props) => (
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents={isSheetReady ? "auto" : "none"}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCloseTogether}>
          <BottomSheetBackdrop
            {...props}
            pressBehavior="none"
            appearsOnIndex={0}
            disappearsOnIndex={-1}
            opacity={0.5}
          />
        </Pressable>

        <View
          className="absolute left-5 right-5 top-20 items-center"
          pointerEvents="box-auto"
        >
          <Banner />
        </View>
      </View>
    ),
    [isSheetReady, onCloseTogether],
  );

  const handlePickCategory = useCallback(
    (categoryId) => {
      setDraftCategoryId(categoryId);
      setIsCategoryOpen(false);
      requestAnimationFrame(() => inputRef.current?.focus?.());
    },
    [inputRef],
  );

  const handleClearText = useCallback(() => {
    setEditingText("");
    requestAnimationFrame(() => inputRef.current?.focus?.());
  }, [inputRef]);

  const handleDismiss = useCallback(() => {
    setIsCategoryOpen(false);
    setDraftCategoryId(initialCategoryId);
    setSelectedToolKey(null);
    setMemoText("");
    setEditingText("");
    setHasAppliedTodoDate(false);
    setIsSheetReady(false);
    setAlarmTime(null);
    setHasPickedAlarmTime(false);
    setAlarmDraftDate(new Date());
    setIsIosInlineAlarmPickerOpen(false);
    resetEditHydrationRefs();
    onDismiss?.();
    isSubmittingRef.current = false;
  }, [
    initialCategoryId,
    onDismiss,
    resetEditHydrationRefs,
    setHasAppliedTodoDate,
    setSelectedToolKey,
  ]);

  const hasEditChanges = useMemo(() => {
    if (mode !== "edit") return true;

    const initial = initialRef.current;
    if (!initial.todoId) return false;

    if (normalizeDesc(initial.description) !== normalizeDesc(editingText)) {
      return true;
    }

    if (initial.categoryId != null && initial.categoryId !== draftCategoryId) {
      return true;
    }

    if (normalizeMemo(initial.memo) !== normalizeMemo(memoText)) {
      return true;
    }

    const initialNotifyAt = initial.notifyAt;
    const currentNotifyAt = hasPickedAlarmTime
      ? buildNotifyAt({ dateStr: todoDetail?.date, timeStr: alarmTime })
      : null;

    if (initialNotifyAt !== currentNotifyAt) {
      return true;
    }

    if (hasAppliedTodoDate) {
      const nextDateStr = toYYYYMMDD(todoDate);
      if (nextDateStr && nextDateStr !== (todoDetail?.date ?? null)) {
        return true;
      }
    }

    const repeatDraft = useRepeatEditorStore.getState().getRepeatPayload?.();
    const currentRepeatPayload = buildCreateRecurrencePayload(repeatDraft, {
      alarmTimeHHmm: hasPickedAlarmTime ? alarmTime : null,
    });

    const initialHasRecurrence = !!initial.recurrenceId;
    const isRepeatCleared = repeatDraft?.repeatCycle === "unset";

    if (initialHasRecurrence && isRepeatCleared) return true;
    if (!initial.recurrenceId && !!currentRepeatPayload) return true;

    if (
      initial.recurrenceId &&
      currentRepeatPayload &&
      !isSameRecurrenceBody(
        initialRecurrencePayloadRef.current,
        currentRepeatPayload,
      )
    ) {
      return true;
    }

    return false;
  }, [
    mode,
    editingText,
    draftCategoryId,
    memoText,
    hasPickedAlarmTime,
    alarmTime,
    todoDetail?.date,
    hasAppliedTodoDate,
    todoDate,
    repeatSnapshot,
  ]);

  const handleSubmitInternal = useCallback(async () => {
    const text = normalizeDesc(editingText);

    if (!text) {
      return;
    }
    if (isSubmittingRef.current) {
      return;
    }

    if (mode !== "edit") {

      const text = (editingText ?? "").trim();
      if (!text) return;
      if (isSubmittingRef.current) return;

      isSubmittingRef.current = true;

      try {
        const dateStr = toYYYYMMDD(todoDate);

        const notifyAt = hasPickedAlarmTime
          ? buildNotifyAt({
            dateStr,
            timeStr: alarmTime,
          })
          : null;

        const repeatDraft = useRepeatEditorStore.getState().getRepeatPayload?.();

        const recurrence = buildCreateRecurrencePayload(repeatDraft, {
          alarmTimeHHmm: hasPickedAlarmTime ? alarmTime : null,
        });

        await onSubmit?.({
          categoryId: draftCategoryId,
          description: text,
          date: dateStr,
          memo: normalizeMemo(memoText),
          notifyAt,
          recurrence,
        });

        onCloseAfterSubmit?.();
      } catch (e) {
        console.log("create todo error", e);
      } finally {
        isSubmittingRef.current = false;
      }

      return;
    }

    if (!numericTodoId) return;

    isSubmittingRef.current = true;

    const initial = initialRef.current;
    const currentDescription = normalizeDesc(editingText);
    const currentCategoryId = draftCategoryId;
    const currentMemo = normalizeMemo(memoText);

    const initialNotifyAt = initial.notifyAt;
    const currentNotifyAt = hasPickedAlarmTime
      ? buildNotifyAt({
        dateStr: todoDetail?.date,
        timeStr: alarmTime,
      })
      : null;

    if (currentNotifyAt) {
      const alarmDate = new Date(currentNotifyAt);

      if (alarmDate < new Date()) {
        toast.show("알림 시간은 현재 시간 이후로 설정해야 합니다.");
        isSubmittingRef.current = false;
        return;
      }
    }

    const repeatDraft = useRepeatEditorStore.getState().getRepeatPayload?.();

    const repeatPayload = buildCreateRecurrencePayload(repeatDraft, {
      alarmTimeHHmm: hasPickedAlarmTime ? alarmTime : null,
    });

    if (todoDetail?.recurrence) {
      const nextDateStr = hasAppliedTodoDate
        ? toYYYYMMDD(todoDate)
        : todoDetail?.date;

      const isRepeatCleared = repeatDraft?.repeatCycle === "unset";

      await onSubmit?.({
        todo: {
          ...todoDetail,
          id: numericTodoId,
          recurrenceId:
            todoDetail?.recurrence?.recurrenceId ?? todoDetail?.recurrenceId ?? true,
        },
        text: currentDescription,
        description: currentDescription,
        title: currentDescription,
        categoryId: currentCategoryId,
        date: nextDateStr,
        memo: currentMemo,
        notifyAt: currentNotifyAt,
        recurrence: isRepeatCleared ? null : repeatPayload,
        isCancelRecurrence,
      });

      isSubmittingRef.current = false;
      return;
    }

    const tasks = [];

    if (
      normalizeDesc(initial.description) !== currentDescription &&
      currentDescription.length > 0
    ) {
      tasks.push(() =>
        updateDescription({
          todoId: numericTodoId,
          description: currentDescription,
        }),
      );
    }

    if (initial.categoryId != null && initial.categoryId !== currentCategoryId) {
      tasks.push(() =>
        updateCategory({
          todoId: numericTodoId,
          categoryId: currentCategoryId,
        }),
      );
    }

    // 반복 instance 는 알림/메모 변경 시 Instance Override 로 저장 (updateTodoInstance scope: THIS).
    // 그 외 일반 todo 는 기존 setAlarm/deleteAlarm/updateMemo 사용.
    const alarmChanged = initialNotifyAt !== currentNotifyAt;
    const memoChanged = normalizeMemo(initial.memo) !== currentMemo;
    const isRecurringInstance = !!todoDetail?.recurrence;

    if (isRecurringInstance && (alarmChanged || memoChanged)) {
      // 알림 + 메모 를 하나의 override PATCH 로 묶어 전송
      const payload = {};
      if (alarmChanged) {
        const alarmTimeStr = currentNotifyAt
          ? String(currentNotifyAt).split("T")[1] ?? null
          : null;
        payload.isAlarmEnabled = !!alarmTimeStr;
        payload.alarmTime = alarmTimeStr;
      }
      if (memoChanged) {
        payload.memo = currentMemo;
      }
      tasks.push(() =>
        updateTodoInstance({
          instanceId: numericTodoId,
          body: {
            scope: "THIS",
            payload,
          },
        }),
      );
    } else {
      // 일반 todo — 기존 로직
      if (memoChanged) {
        tasks.push(() => updateMemo({ todoId: numericTodoId, memo: currentMemo }));
      }
      if (alarmChanged) {
        if (initialNotifyAt && !currentNotifyAt) {
          tasks.push(() => deleteAlarm({ todoId: numericTodoId }));
        } else if (currentNotifyAt) {
          tasks.push(() =>
            setAlarm({
              todoId: numericTodoId,
              notifyAt: currentNotifyAt,
            }),
          );
        }
      }
    }

    if (repeatPayload) {
      const hasRequired =
        repeatPayload?.type &&
        repeatPayload?.startDate &&
        (repeatPayload.type === "DAILY"
          ? true
          : Array.isArray(repeatPayload?.frequencyValues) &&
          repeatPayload.frequencyValues.length > 0);

      if (!hasRequired) {
        toast.show("반복 설정 정보를 다시 확인해주세요.");
        isSubmittingRef.current = false;
        return;
      }

      tasks.push(() =>
        createRecurrence({
          todoId: numericTodoId,
          ...repeatPayload,
        }),
      );
    }

    if (hasAppliedTodoDate) {
      const initialDateStr = todoDetail?.date ?? null;
      const nextDateStr = toYYYYMMDD(todoDate);

      if (nextDateStr && nextDateStr !== initialDateStr) {
        tasks.push(() =>
          updateTodoDate({
            todoId: numericTodoId,
            date: nextDateStr,
          }),
        );
      }
    }

    if (tasks.length === 0) {
      isSubmittingRef.current = false;
      onCloseAfterSubmit?.();
      return;
    }

    try {
      for (const task of tasks) {
        await task();
      }
      onEditSuccess?.(draftCategoryId);
      onCloseAfterSubmit?.();
    } catch (e) {
      // console.log("edit submit error", e);
      isSubmittingRef.current = false;
    }
  }, [
    mode,
    editingText,
    draftCategoryId,
    memoText,
    todoDate,
    hasPickedAlarmTime,
    alarmTime,
    todoDetail?.date,
    hasAppliedTodoDate,
    numericTodoId,
    updateDescription,
    updateCategory,
    updateMemo,
    deleteAlarm,
    setAlarm,
    updateTodoInstance,
    createRecurrence,
    updateTodoDate,
    onSubmit,
    onEditSuccess,
    onCloseAfterSubmit,
    isCancelRecurrence,
  ]);

  const handleSheetAnimate = useCallback(
    (fromIndex, toIndex) => {
      if (fromIndex === -1 && toIndex >= 0) {
        sheetReadyTimerRef.current = setTimeout(() => {
          setIsSheetReady(true);

          if (!isReturningFromBackgroundRef.current) {
            requestAnimationFrame(() => {
              focusTitleInput();
            });
          }
        }, Platform.OS === "ios" ? 300 : 100);
      }

      if (toIndex === -1) {
        if (sheetReadyTimerRef.current) {
          clearTimeout(sheetReadyTimerRef.current);
          sheetReadyTimerRef.current = null;
        }
        setIsSheetReady(false);
      }
    },
    [focusTitleInput, isReturningFromBackgroundRef],
  );

  const selectedCategoryColor = useMemo(() => {
    const found = categories.find(
      (c) => c.categoryId === draftCategoryId
    );
    return found?.color;
  }, [categories, draftCategoryId]);

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      enableDynamicSizing
      maxDynamicContentSize={650}
      backdropComponent={renderBackdrop}
      onDismiss={handleDismiss}
      onAnimate={handleSheetAnimate}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      backgroundStyle={{ backgroundColor: colors.wt }}
      handleIndicatorStyle={{ backgroundColor: colors.gr200, width: "38.4%" }}
      enableContentPanningGesture={false}
      enablePanDownToClose={false}
      enableHandlePanningGesture={false}
    >
      <BottomSheetView style={vars(themeVariables(colors))}>
        <View className="relative">
          {!isSheetReady && (
            <View
              style={[StyleSheet.absoluteFill, { zIndex: 10 }]}
              pointerEvents="box-only"
            />
          )}

          <View
            className="px-5 pt-2"
            style={{ paddingBottom: isKeyboardVisible ? 0 : insets.bottom }}
          >
            <CategorySelector
              categories={categories}
              draftCategoryId={draftCategoryId}
              categoryLabel={categoryLabel}
              isCategoryOpen={isCategoryOpen}
              setIsCategoryOpen={setIsCategoryOpen}
              onPickCategory={handlePickCategory}
            />

            <EditTodoSection
              mode={mode}
              inputRef={inputRef}
              memoInputRef={memoInputRef}
              editingText={editingText}
              setEditingText={setEditingText}
              memoText={memoText}
              setMemoText={setMemoText}
              handleSubmitInternal={handleSubmitInternal}
              isSubmitEnabled={isSubmitEnabled}
              hasEditChanges={hasEditChanges}
              isTitleFocused={isTitleFocused}
              setIsTitleFocused={setIsTitleFocused}
              isMemoFocused={isMemoFocused}
              setIsMemoFocused={setIsMemoFocused}
              handleClearText={handleClearText}
              isMemoOpen={isMemoOpen}
              selectedToolKey={selectedToolKey}
              onSelectTool={onSelectTool}
              selectedCategoryColor={selectedCategoryColor}
            />
            <SelectDatePanel
              visible={isSelectDateOpen}
              todoMonthCursor={todoMonthCursor}
              setTodoMonthCursor={setTodoMonthCursor}
              draftTodoDate={draftTodoDate}
              setDraftTodoDate={setDraftTodoDate}
              today={today}
              todoMonthGrid={todoMonthGrid}
              isSameDay={isSameDay}
              addMonths={addMonths}
              handlePickDate={handlePickTodoDateFromCalendar}
              handleApply={handleApplyTodoDate}
              isWheelOpen={isTodoYearMonthWheelOpen}
              setIsWheelOpen={setIsTodoYearMonthWheelOpen}
              wheelYear={todoWheelInitialYear}
              setWheelYear={setTodoWheelInitialYear}
              wheelMonth={todoWheelInitialMonth}
              setWheelMonth={setTodoWheelInitialMonth}
            />

            <AlarmPanel
              visible={selectedToolKey === "alarm"}
              alarmDraftDate={alarmDraftDate}
              alarmTime={alarmTime}
              hasPickedAlarmTime={hasPickedAlarmTime}
              isIosInlineAlarmPickerOpen={isIosInlineAlarmPickerOpen}
              setAlarmDraftDate={setAlarmDraftDate}
              setAlarmTime={setAlarmTime}
              setHasPickedAlarmTime={setHasPickedAlarmTime}
              setIsIosInlineAlarmPickerOpen={setIsIosInlineAlarmPickerOpen}
              todoDateStr={mode === "edit" ? todoDetail?.date : toYYYYMMDD(todoDate)}
              isInheritingRepeatAlarm={isInheritingRepeatAlarm}
              onClosePanel={() => closePanelAndFocusTitle("alarm")}
            />

            <RepeatSettingsSection
              visible={isRepeatOpen}
              openKey={openRepeatDropdownKey}
              onToggleOpenKey={toggleRepeatDropdown}
            />
          </View>
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

export default TodoEditorSheet;
