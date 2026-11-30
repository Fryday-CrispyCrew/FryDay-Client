import { useThemeColors, resolveThemeColor } from "../../../shared/styles/theme";
import { createTodoDeleteGuard } from "../lib/todoDeleteGuard";
import React, { useMemo, useState, useCallback, useEffect, useRef } from "react";
import { View, TouchableOpacity } from "react-native";
import DraggableFlatList from "react-native-draggable-flatlist";
import AsyncStorage from "@react-native-async-storage/async-storage";

import TodoEditorSheet from "./TodoEditorSheet/TodoEditorSheet";
import TodoBoardSkeleton from "./TodoBoardSkeleton";
import { useTodoEditorController } from "../hooks/useTodoEditorController";

import AppText from "../../../shared/components/AppText";
import DragHandleIcon from "../assets/svg/DragHandle.svg";
import DeleteIcon from "../assets/svg/Delete.svg";
import StartDateIcon from "../assets/svg/StartDate.svg";
import TomorrowIcon from "../assets/svg/Tomorrow.svg";
import TodoRadioOnIcon from "../assets/svg/RadioOn.svg";
import TodoRadioOffIcon from "../assets/svg/RadioOff.svg";
import ChevronIcon from "../../../shared/components/ChevronIcon";
import PlusIcon from "../assets/svg/Plus.svg";
import Dotted from "../../calendar/assets/svg/Dotted.svg";

import { useCategoriesQuery } from "../queries/category/useCategoriesQuery";
import { useCreateTodoMutation } from "../queries/sheet/useCreateTodoMutation";
import { useMoveTodoTomorrowMutation } from "../queries/home/useMoveTodoTomorrowMutation";
import { useMoveTodoTodayMutation } from "../queries/home/useMoveTodoTodayMutation";
import { useDeleteTodoMutation } from "../queries/home/useDeleteTodoMutation";
import { useToggleTodoCompletionMutation } from "../queries/home/useToggleTodoCompletionMutation";
import { useReorderHomeTodosMutation } from "../queries/home/useReorderHomeTodosMutation";

import { useModalStore } from "../../../shared/stores/modal/modalStore";
import { toast } from "../../../shared/components/toast/CenterToast";
import colors from "../../../shared/styles/colors";
import { Swipeable } from "react-native-gesture-handler";
import BorderButton from "../../../shared/components/BorderButton";
import CategoryIcon from "../../../shared/assets/svg/Category.svg";
import { useUpdateTodoMemoMutation } from "../queries/sheet/content/useUpdateTodoMemoMutation";
import { useSetTodoAlarmMutation } from "../queries/sheet/alarm/useSetTodoAlarmMutation";
import { useCreateTodoRecurrenceMutation } from "../queries/sheet/repeat/useCreateTodoRecurrenceMutation";
import { useUpdateTodoDateMutation } from "../queries/sheet/date/useUpdateTodoDateMutation";
import { useDeleteTodoInstanceMutation } from "../queries/sheet/repeat/useDeleteTodoInstanceMutation";
import { useUpdateTodoInstanceMutation } from "../queries/sheet/repeat/useUpdateTodoInstanceMutation";
import { useCancelTodoInstanceMutation } from "../queries/sheet/repeat/useCancelTodoInstanceMutation";

function Chevron({ isOpen, color }) {
  return (
    <ChevronIcon
      direction={isOpen ? "up" : "down"}
      size={14}
      color={color}
      strokeWidth={2}
    />
  );
}

function TodoItem({
  item,
  isActive,
  onToggleDone,
  onDelete,
  deleteDisabled,
  onLongPressDrag,
  onPressItem,
  onDoToday,
  onDoTomorrow,
  isViewingToday,
  categoryColor,
}) {
  const colors = useThemeColors();
  const renderRightActions = () => (
    <View className="flex-row items-center pr-[2px] pl-[6px]">
      <TouchableOpacity
        style={{ backgroundColor: categoryColor, opacity: deleteDisabled ? 0.4 : 1 }}
        className="mr-1.5 h-[35px] w-12 items-center justify-center rounded-xl"
        activeOpacity={0.7}
        disabled={deleteDisabled}
        accessibilityState={{ disabled: deleteDisabled }}
        onPress={() => onDelete(item)}
      >
        <DeleteIcon width={24} height={24} color={colors.wt} />
      </TouchableOpacity>

      {isViewingToday ? (
        <TouchableOpacity
          style={{ borderColor: categoryColor }}
          className="h-[35px] w-12 items-center justify-center rounded-xl border-2 bg-wt"
          activeOpacity={0.7}
          onPress={() => onDoTomorrow?.(item)}
        >
          <TomorrowIcon width={24} height={24} color={categoryColor} />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={{ borderColor: categoryColor }}
          className="h-[35px] w-12 items-center justify-center rounded-xl border-2 bg-wt"
          activeOpacity={0.7}
          onPress={() => onDoToday?.(item)}
        >
          <StartDateIcon width={24} height={24} color={categoryColor} />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View>
      <Swipeable
        renderRightActions={renderRightActions}
        overshootRight={false}
        friction={2}
        rightThreshold={30}
      >
        <View
          className="min-h-[36px] flex-row items-center rounded-xl bg-wt"
          style={isActive ? { backgroundColor: "#F2F2F2" } : undefined}
        >
          <TouchableOpacity
            onLongPress={onLongPressDrag}
            delayLongPress={180}
            hitSlop={8}
            className="mr-1.5 items-center justify-center px-1.5"
            activeOpacity={0.8}
          >
            <DragHandleIcon width={12} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-1"
            onPress={() => onPressItem?.(item)}
          >
            <AppText variant="M500" className="text-bk">
              {item.title || item.description || item.name || ""}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            className="rounded-lg px-1 py-1"
            activeOpacity={0.6}
            onPress={() => onToggleDone(item.id)}
          >
            {item.done ? (
              <TodoRadioOnIcon width={24} height={24} color={categoryColor} />
            ) : (
              <TodoRadioOffIcon color={colors.gr200} width={24} height={24} />
            )}
          </TouchableOpacity>
        </View>
      </Swipeable>

      {item.memo ? (
        <AppText
          variant="M400"
          className="pl-[30px] pr-1.5 text-[12px] leading-[18px] text-gr500"
        >
          {item.memo}
        </AppText>
      ) : null}
    </View>
  );
}

function CategoryHeader({
  category,
  isOpen,
  isFirst,
  onToggleSection,
  onPressAddTodo,
}) {
  const colors = useThemeColors();
  const color = resolveThemeColor(category.color, colors) ?? colors.or;

  return (
    <View
      className="flex-row items-center justify-between"
      style={{ paddingTop: isFirst ? 18 : 24 }}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onToggleSection(category.categoryId)}
        style={{
          backgroundColor: color,
          borderColor: color,
          borderRadius: 24,
        }}
        className="flex-row items-center border px-2.5 py-1.5"
      >
        <AppText variant="M600" style={{ color: colors.wt }}>
          {category.label}
        </AppText>
        <View className="w-1" />
        <Chevron isOpen={isOpen} color={colors.wt} />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onPressAddTodo(category.categoryId)}
        className="px-1.5 py-2"
      >
        <View className="flex-row items-center gap-1">
          <AppText variant="M600" style={{ color }}>
            새 투두 튀기기
          </AppText>
          <PlusIcon width={14} height={14} color={color} />
        </View>
      </TouchableOpacity>
    </View>
  );
}

export default function TodoBoardSection({
  navigation,
  date,
  isViewingToday,
  ListHeaderComponent,
  todos: todosProp,
  setParentScrollEnabled,
}) {
  const colors = useThemeColors();
  const { open, close } = useModalStore();

  const { data: rawCategories = [], isLoading: isCategoriesLoading } =
    useCategoriesQuery();

  const categories = useMemo(() => {
    const arr = Array.isArray(rawCategories) ? rawCategories : [];
    return arr
      .slice()
      .sort((a, b) => (a?.displayOrder ?? 0) - (b?.displayOrder ?? 0))
      .map((c) => ({
        categoryId: c.id,
        label: c.name,
        color: c.colorHex,
      }));
  }, [rawCategories]);

  const [todos, setTodos] = useState(Array.isArray(todosProp) ? todosProp : []);
  const deleteGuard = useRef(createTodoDeleteGuard());
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const executeDelete = useCallback(async (id, request) => {
    try {
      await deleteGuard.current.run(id, async () => {
        setDeletingIds((prev) => new Set(prev).add(String(id)));
        try {
          await request();
          setTodos((prev) => prev.filter((todo) => String(todo.id) !== String(id)));
        } catch (error) {
          setDeletingIds((prev) => {
            const next = new Set(prev);
            next.delete(String(id));
            return next;
          });
          throw error;
        }
      });
    } catch {
      // 오류 안내는 mutation의 공통 API 처리에 맡기고 재시도를 허용한다.
    }
  }, []);
  const [selectedTodoId, setSelectedTodoId] = useState(null);
  const [openMap, setOpenMap] = useState({});
  const [didInitOpenMap, setDidInitOpenMap] = useState(false);

  useEffect(() => {
    setTodos(Array.isArray(todosProp) ? todosProp : []);
  }, [todosProp]);

  useEffect(() => {
    if (didInitOpenMap) return;
    if (!Array.isArray(categories) || categories.length === 0) return;

    const initial = {};
    for (const c of categories) initial[c.categoryId] = true;
    setOpenMap(initial);
    setDidInitOpenMap(true);
  }, [categories, didInitOpenMap]);

  const { mutateAsync: createTodoMutateAsync } = useCreateTodoMutation();
  const { mutateAsync: moveTodoTomorrowMutateAsync } =
    useMoveTodoTomorrowMutation();
  const { mutateAsync: moveTodoTodayMutateAsync } = useMoveTodoTodayMutation();
  const { mutateAsync: deleteTodoMutateAsync } = useDeleteTodoMutation();
  const { mutateAsync: toggleCompletionMutateAsync } =
    useToggleTodoCompletionMutation();
  const { mutateAsync: reorderTodosMutateAsync } =
    useReorderHomeTodosMutation();

  const { mutateAsync: updateMemoMutateAsync } =
    useUpdateTodoMemoMutation();

  const { mutateAsync: setAlarmMutateAsync } =
    useSetTodoAlarmMutation();

  const { mutateAsync: createRecurrenceMutateAsync } =
    useCreateTodoRecurrenceMutation();

  const { mutateAsync: updateTodoDateMutateAsync } =
    useUpdateTodoDateMutation();

  const { mutateAsync: deleteTodoInstanceMutateAsync } =
    useDeleteTodoInstanceMutation();

  const { mutateAsync: updateTodoInstanceMutateAsync } =
    useUpdateTodoInstanceMutation();

  const { mutateAsync: cancelTodoInstanceMutateAsync } =
    useCancelTodoInstanceMutation();

  const isRecurringTodo = (todo) => {
    const rid = todo?.recurrenceId;
    return rid !== null && rid !== undefined && Number(rid) !== 0;
  };

  const INSTANCE_SCOPE = {
    THIS: "THIS",
    THIS_AND_FUTURE: "THIS_AND_FUTURE",
    ALL: "ALL",
  };

  // 반복/instance mutation 실패 시 공용 토스트 (요청 4)
  const handleTodoUpdateError = useCallback((e) => {
    const status = e?.response?.status;
    const errorCode = e?.response?.data?.errorCode;
    if (status === 400 && errorCode === "ALARM_TIME_IN_PAST") {
      toast.show("알림 시간은 현재 시간 이후로 설정해야 합니다.");
      return;
    }
    if (status === 400 && errorCode === "INVALID_INPUT_VALUE") {
      toast.show("입력값을 다시 확인해주세요.");
      return;
    }
    // 그 외는 axios interceptor 의 공용 토스트 (MUTATION_ERROR) 가 처리
  }, []);

  const openRecurringEditModal = useCallback(
    ({ todo, payload, onDone, isCancelRecurrence = false }) => {
      const instanceId = Number(todo?.id);
      if (!instanceId || deleteGuard.current.isBlocked(instanceId)) return;

      const handleUpdate = async (scope) => {
        try {
          if (isCancelRecurrence) {
            await cancelTodoInstanceMutateAsync({
              instanceId,
              body: { scope },
            });
          } else {
            await updateTodoInstanceMutateAsync({
              instanceId,
              body: {
                scope,
                payload,
              },
            });
          }
          onDone?.();
        } catch (e) {
          handleTodoUpdateError(e);
        }
        close();
      };

      open({
        title: "반복 일정 수정",
        showClose: true,
        closeOnBackdrop: true,
        buttons: [
          {
            label: "이 투두만 수정",
            variant: "outline",
            onPress: () => handleUpdate(INSTANCE_SCOPE.THIS),
          },
          {
            label: "이 투두 포함 이후 모든 투두 수정",
            variant: "outline",
            onPress: () => handleUpdate(INSTANCE_SCOPE.THIS_AND_FUTURE),
          },
          {
            label: "모든 투두 수정",
            variant: "outline",
            onPress: () => handleUpdate(INSTANCE_SCOPE.ALL),
          },
        ],
      });
    },
    [open, close, updateTodoInstanceMutateAsync, cancelTodoInstanceMutateAsync, handleTodoUpdateError],
  );

  const editor = useTodoEditorController({
    categories,
    selectedDate: date,

    onSubmitTodo: async ({
                           todo,
                           text,
                           title,
                           description,
                           categoryId,
                           date: submitDate,
                           memo,
                           notifyAt,
                           recurrence,
                           onDone,
                           isCancelRecurrence,
                         }) => {
      if (!todo?.id) {
        const created = await createTodoMutateAsync({
          description: text,
          categoryId,
          date: submitDate,
        });

        const todoId = created?.data?.id ?? created?.id;
        if (!todoId) return;

        if (memo?.trim()) {
          await updateMemoMutateAsync({
            todoId,
            memo: memo.trim(),
          });
        }

        if (notifyAt) {
          await setAlarmMutateAsync({
            todoId,
            notifyAt,
          });
        }

        if (recurrence) {
          await createRecurrenceMutateAsync({
            todoId,
            ...recurrence,
          });
        }

        setOpenMap((prev) => ({
          ...prev,
          [categoryId]: true,
        }));

        return;
      }

      const instanceId = Number(todo.id);

      const nextTitle =
        description ||
        title ||
        text ||
        "";
      const nextMemo = memo?.trim() ?? "";
      const prevMemo = todo?.memo?.trim() ?? "";
      const nextAlarmTime = notifyAt ? String(notifyAt).split("T")[1] : null;
      const prevAlarmTime = todo?.alarmTime ?? todo?.alarm?.notifyAt ?? null;

      // (요청 1) 반복 투두는 title/memo/alarm 을 항상 화면 현재 값으로 전송.
      // diff 로 만들면 override 값 기준 비교 때문에 다른 회차 반영 누락됨.
      // 서버 규약: null = 변경 없음, 값 = 적용. 전체 값 전송 안전 + 멱등.
      const buildFullPayload = () => {
        const p = {};
        if (nextTitle) p.title = nextTitle;
        p.memo = nextMemo;
        p.isAlarmEnabled = !!nextAlarmTime;
        if (nextAlarmTime) p.alarmTime = nextAlarmTime;
        if (recurrence?.startDate) p.startDate = recurrence.startDate;
        if (recurrence?.endDate) p.endDate = recurrence.endDate;
        return p;
      };

      // 유저 실제 변경 감지 (모달 노출 여부 판정용, payload 는 항상 full 전송)
      const titleChanged =
        nextTitle && nextTitle !== (todo?.title || todo?.description || "");
      const memoChanged = nextMemo !== prevMemo;
      const alarmChanged = nextAlarmTime !== prevAlarmTime;

      if (isRecurringTodo(todo)) {
        const fullPayload = buildFullPayload();

        // 정책 4.2.2: 알림 변경은 확인 모달에서 이미 override(THIS) 결정됨.
        // 알림만 변경 → 3가지 선택지 (4.1) 모달 스킵, THIS scope 로 바로 저장.
        const isAlarmOnly =
          !isCancelRecurrence &&
          alarmChanged &&
          !titleChanged &&
          !memoChanged;

        if (isAlarmOnly) {
          const overridePayload = { ...fullPayload };
          delete overridePayload.startDate;
          delete overridePayload.endDate;
          try {
            await updateTodoInstanceMutateAsync({
              instanceId,
              body: {
                scope: INSTANCE_SCOPE.THIS,
                payload: overridePayload,
              },
            });
            onDone?.();
          } catch (e) {
            handleTodoUpdateError(e);
          }
          return;
        }

        openRecurringEditModal({
          todo,
          payload: fullPayload,
          onDone,
          isCancelRecurrence,
        });
        return;
      }

      // 비반복 투두 — 기존 diff 기반 payload
      const payload = {};
      if (titleChanged) payload.title = nextTitle;
      if (memoChanged) payload.memo = nextMemo;
      if (alarmChanged) {
        payload.isAlarmEnabled = !!nextAlarmTime;
        payload.alarmTime = nextAlarmTime;
      }
      if (recurrence?.startDate) payload.startDate = recurrence.startDate;
      if (recurrence?.endDate) payload.endDate = recurrence.endDate;

      try {
        await updateTodoInstanceMutateAsync({
          instanceId,
          body: {
            scope: INSTANCE_SCOPE.THIS,
            payload,
          },
        });
      } catch (e) {
        handleTodoUpdateError(e);
      }
    },
  });

  const groupedTodos = useMemo(() => {
    const by = {};
    for (const c of categories) by[c.categoryId] = [];
    for (const t of todos) {
      const key = Number(t.categoryId);
      if (!by[key]) by[key] = [];
      by[key].push(t);
    }
    return by;
  }, [categories, todos]);

  const mergeByCategoryOrder = useCallback(
    (sourceGrouped) => {
      const merged = [];
      for (const c of categories) {
        merged.push(...(sourceGrouped[c.categoryId] ?? []));
      }
      return merged;
    },
    [categories],
  );

  const handleRequestDeleteTodo = useCallback(
    async (todo) => {
      const instanceId = Number(todo?.id);
      if (!instanceId) return;

      if (isRecurringTodo(todo)) {
        open({
          title: "반복 일정 삭제",
          showClose: true,
          closeOnBackdrop: true,
          buttons: [
            {
              label: "이 투두만 삭제",
              variant: "outline",
              onPress: async () => {
                await executeDelete(instanceId, () => deleteTodoInstanceMutateAsync({
                  instanceId,
                  body: { scope: INSTANCE_SCOPE.THIS },
                }));
              },
            },
            {
              label: "이 투두 포함 이후 모든 투두 삭제",
              variant: "outline",
              onPress: async () => {
                await executeDelete(instanceId, () => deleteTodoInstanceMutateAsync({
                  instanceId,
                  body: { scope: INSTANCE_SCOPE.THIS_AND_FUTURE },
                }));
              },
            },
            {
              label: "모든 투두 삭제",
              variant: "outline",
              onPress: async () => {
                await executeDelete(instanceId, () => deleteTodoInstanceMutateAsync({
                  instanceId,
                  body: { scope: INSTANCE_SCOPE.ALL },
                }));
              },
            },
          ],
        });

        return;
      }

      await executeDelete(instanceId, () => deleteTodoMutateAsync({ todoId: instanceId }));
    },
    [open, deleteTodoMutateAsync, deleteTodoInstanceMutateAsync, executeDelete],
  );

  const handlePressTodoInput = useCallback(
    (payload) => {
      const id = payload?.id ? Number(payload.id) : null;
      setSelectedTodoId(id);
      editor.openEditor?.(payload);
    },
    [editor],
  );

  const toggleTodoDone = useCallback(
    async (id) => {
      let prevDone = false;

      setTodos((prev) =>
        prev.map((todo) => {
          if (todo.id !== id) return todo;
          prevDone = !!todo.done;
          return { ...todo, done: !todo.done };
        }),
      );

      try {
        await toggleCompletionMutateAsync({ todoId: Number(id) });
      } catch (e) {
        setTodos((prev) =>
          prev.map((todo) =>
            todo.id === id ? { ...todo, done: prevDone } : todo,
          ),
        );
      }
    },
    [toggleCompletionMutateAsync],
  );

  const handleToggleSection = useCallback((categoryId) => {
    setOpenMap((prev) => ({ ...prev, [categoryId]: !prev?.[categoryId] }));
  }, []);

  const handlePressAddTodo = useCallback(
    (categoryId) => {
      handlePressTodoInput({ id: null, title: "", categoryId, mode: "create" });
    },
    [handlePressTodoInput],
  );

  const toYmd = (d) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const todayStr = toYmd(new Date());
  const tomorrowStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toYmd(d);
  })();

  const handleDoToday = useCallback(
    async (todo) => {
      const todoId = Number(todo?.id);
      const isDone = !!todo?.done;
      const storageKey = isDone ? "doNotAsk_doTodayAgain" : "doNotAsk_doToday";

      const skip = await AsyncStorage.getItem(storageKey);
      if (skip === "true") {
        if (isDone) {
          await createTodoMutateAsync({
            description: todo?.title ?? todo?.description ?? "",
            categoryId: todo?.categoryId,
            date: todayStr,
          });
        } else {
          await moveTodoTodayMutateAsync({ todoId });
        }
        toast.show("해당 튀김을 오늘 튀기기로 설정했어요");
        return true;
      }

      return new Promise((resolve) => {
        open({
          title: isDone ? "오늘 또 하기" : "오늘 하기",
          description: isDone
            ? "투두가 오늘 날짜로 복사되며,\n완료한 기존 투두도 유지돼요.\n오늘 하기로 설정할까요?"
            : "투두가 오늘 날짜로 이동하며,\n남은 기존 투두는 삭제돼요.\n오늘 하기로 설정할까요?",
          closeOnBackdrop: true,
          showClose: true,
          showDoNotAskAgain: true,
          primary: {
            label: "네, 설정할래요",
            variant: "outline",
            closeAfterPress: false,
            onPress: async (doNotAskAgain) => {
              try {
                if (doNotAskAgain) {
                  await AsyncStorage.setItem(storageKey, "true");
                }
                if (isDone) {
                  await createTodoMutateAsync({
                    description: todo?.title ?? "",
                    categoryId: todo?.categoryId,
                    date: todayStr,
                  });
                } else {
                  await moveTodoTodayMutateAsync({ todoId });
                }
                toast.show("해당 튀김을 오늘 튀기기로 설정했어요");
                resolve(true);
              } finally {
                close();
              }
            },
          },
          secondary: {
            label: "아니요, 그만둘래요",
            variant: "outline",
            closeAfterPress: true,
            onPress: () => resolve(false),
          },
          onClose: () => resolve(false),
        });
      });
    },
    [close, createTodoMutateAsync, moveTodoTodayMutateAsync, open, todayStr],
  );

  const handleDoTomorrow = useCallback(
    async (todo) => {
      const todoId = Number(todo?.id);
      const isDone = !!todo?.done;
      const storageKey = isDone
        ? "doNotAsk_doTomorrowAgain"
        : "doNotAsk_doTomorrow";

      const skip = await AsyncStorage.getItem(storageKey);
      if (skip === "true") {
        if (isDone) {
          await createTodoMutateAsync({
            description: todo?.title ?? "",
            categoryId: todo?.categoryId,
            date: tomorrowStr,
          });
        } else {
          await moveTodoTomorrowMutateAsync({ todoId });
        }
        toast.show("해당 튀김을 내일 튀기기로 설정했어요");
        return true;
      }

      return new Promise((resolve) => {
        open({
          title: isDone ? "내일 또 하기" : "내일 하기",
          description: isDone
            ? "투두가 내일 날짜로 복사되며,\n완료한 기존 투두도 유지돼요.\n내일 하기로 설정할까요?"
            : "투두가 내일 날짜로 이동하며,\n남은 기존 투두는 삭제돼요.\n내일 하기로 설정할까요?",
          closeOnBackdrop: true,
          showClose: true,
          showDoNotAskAgain: true,
          primary: {
            label: "네, 설정할래요",
            variant: "outline",
            closeAfterPress: false,
            onPress: async (doNotAskAgain) => {
              try {
                if (doNotAskAgain) {
                  await AsyncStorage.setItem(storageKey, "true");
                }
                if (isDone) {
                  await createTodoMutateAsync({
                    description: todo?.title ?? "",
                    categoryId: todo?.categoryId,
                    date: tomorrowStr,
                  });
                } else {
                  await moveTodoTomorrowMutateAsync({ todoId });
                }
                toast.show("해당 튀김을 내일 튀기기로 설정했어요");
                resolve(true);
              } finally {
                close();
              }
            },
          },
          secondary: {
            label: "아니요, 그만둘래요",
            variant: "outline",
            closeAfterPress: true,
            onPress: () => resolve(false),
          },
          onClose: () => resolve(false),
        });
      });
    },
    [
      close,
      createTodoMutateAsync,
      moveTodoTomorrowMutateAsync,
      open,
      tomorrowStr,
    ],
  );

  const handleDragEnd = useCallback(
    async (categoryId, data) => {
      const nextGrouped = { ...groupedTodos, [categoryId]: data };
      const merged = mergeByCategoryOrder(nextGrouped);

      setTodos(merged);

      const ids = merged
        .map((t) => Number(t.id))
        .filter((n) => Number.isFinite(n));

      try {
        await reorderTodosMutateAsync({ date, ids });
      } finally {
        setParentScrollEnabled?.(true);
      }
    },
    [
      date,
      groupedTodos,
      mergeByCategoryOrder,
      reorderTodosMutateAsync,
      setParentScrollEnabled,
    ],
  );

  const isBoardLoading = isCategoriesLoading;
  const [showBoardSkeleton, setShowBoardSkeleton] = useState(false);

  useEffect(() => {
    if (!isBoardLoading) {
      setShowBoardSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setShowBoardSkeleton(true), 3000);
    return () => clearTimeout(timer);
  }, [isBoardLoading]);

  if (isBoardLoading && showBoardSkeleton) {
    return <TodoBoardSkeleton />;
  }

  return (
    <>
      <View className="pb-9">
        {ListHeaderComponent ? ListHeaderComponent : null}

        {categories.map((category, index) => {
          const categoryId = category.categoryId;
          const sectionTodos = groupedTodos[categoryId] ?? [];
          const isOpen = !!openMap?.[categoryId];
          const color = resolveThemeColor(category.color, colors) ?? colors.or;

          return (
            <View key={categoryId}>
              <CategoryHeader
                category={category}
                isOpen={isOpen}
                isFirst={index === 0}
                onToggleSection={handleToggleSection}
                onPressAddTodo={handlePressAddTodo}
              />

              {isOpen ? (
                <DraggableFlatList
                  data={sectionTodos}
                  extraData={deletingIds}
                  keyExtractor={(item) => String(item.id)}
                  renderItem={({ item, drag, isActive }) => (
                    <View className="pt-0.5">
                      <TodoItem
                        item={item}
                        isActive={isActive}
                        onToggleDone={toggleTodoDone}
                        onDelete={handleRequestDeleteTodo}
                        deleteDisabled={deletingIds.has(String(item.id))}
                        onDoToday={handleDoToday}
                        onDoTomorrow={handleDoTomorrow}
                        isViewingToday={isViewingToday}
                        categoryColor={color}
                        onLongPressDrag={drag}
                        onPressItem={(todo) =>
                          handlePressTodoInput({ ...todo, mode: "edit" })
                        }
                      />
                    </View>
                  )}
                  activationDistance={16}
                  dragItemOverflow={false}
                  scrollEnabled={false}
                  nestedScrollEnabled={false}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ paddingTop: 8 }}
                  ItemSeparatorComponent={() => <View className="h-2" />}
                  onDragBegin={() => {
                    setParentScrollEnabled?.(false);
                  }}
                  onRelease={() => {
                    setParentScrollEnabled?.(true);
                  }}
                  onDragEnd={({ data }) => handleDragEnd(categoryId, data)}
                />
              ) : null}
            </View>
          );
        })}

        <View className=" mt-3">
          <Dotted color={colors.gr100} width="100%" height={1} preserveAspectRatio="none"/>
        </View>

        <View className="mt-[18px]">
          <BorderButton
            icon={<CategoryIcon/>}
            text={"카테고리 관리"}
            borderColor={colors.gr100}
            iconPosition="left"
            backgroundColor={colors.gr100}
            onPress={() =>
              navigation.navigate("Category", {
                screen: "CategList",
              })}
          />
        </View>
      </View>

      <TodoEditorSheet
        {...editor.sheetProps}
        todoId={selectedTodoId}
        onEditSuccess={(categoryId) =>
          setOpenMap((prev) => ({ ...prev, [categoryId]: true }))
        }
        onDismiss={() => {
          setSelectedTodoId(null);
          editor.sheetProps?.onDismiss?.();
        }}
      />
    </>
  );
}
