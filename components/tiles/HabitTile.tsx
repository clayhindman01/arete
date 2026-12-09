import { getCalendar } from "@/lib/db";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { AppColors } from "@/constants/theme";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Card from "../ui/Card";

export default function HabitTile({
  refreshKey,
  statusOverrides,
  onDatePress,
}: {
  refreshKey?: number;
  statusOverrides?: Record<string, string>;
  onDatePress?: (date: string) => void;
}) {
  const days = ["S", "M", "T", "W", "T", "F", "S"];

  const [viewDate, setViewDate] = useState(() => new Date());
  const [calendarData, setCalendarData] = useState<
    Array<{ day?: string; date?: string; status?: string }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMonthKey, setActiveMonthKey] = useState("");
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const mergeStatusOverrides = (
    items: Array<{ day?: string; date?: string; status?: string }>,
  ) => {
    if (!statusOverrides || Object.keys(statusOverrides).length === 0) {
      return items;
    }

    return items.map((entry) => {
      const rawDate = entry.day ?? entry.date;
      const normalizedDate =
        typeof rawDate === "string"
          ? rawDate.includes("T")
            ? rawDate.split("T")[0]
            : rawDate
          : "";

      if (!normalizedDate || !statusOverrides[normalizedDate]) {
        return entry;
      }

      return {
        ...entry,
        status: statusOverrides[normalizedDate],
      };
    });
  };

  const month = viewDate.getMonth();
  const year = viewDate.getFullYear();
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const firstDayIndex = firstDayOfMonth.getDay();
  const daysInMonth = lastDayOfMonth.getDate();
  const leadingEmptyDays = firstDayIndex;
  const totalCells = leadingEmptyDays + daysInMonth;
  const trailingEmptyDays = (7 - (totalCells % 7)) % 7;

  const dayStatusMap = new Map(
    calendarData.map((entry) => {
      const rawDate = entry.day ?? entry.date;
      const normalizedDate =
        typeof rawDate === "string"
          ? rawDate.includes("T")
            ? rawDate.split("T")[0]
            : rawDate
          : "";
      const normalizedStatus =
        typeof entry.status === "string" ? entry.status.toLowerCase() : "none";

      return [normalizedDate, normalizedStatus];
    }),
  );

  const calendarDays = Array.from(
    { length: leadingEmptyDays + daysInMonth + trailingEmptyDays },
    (_, index) => {
      const dayNumber = index - leadingEmptyDays + 1;

      if (dayNumber <= 0 || dayNumber > daysInMonth) {
        return null;
      }

      const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
      const status = dayStatusMap.get(dateKey) ?? "none";

      return {
        day: dayNumber,
        status,
        isToday: dateKey === todayKey,
      };
    },
  );

  const weeks = Array.from(
    { length: Math.ceil(calendarDays.length / 7) },
    (_, index) => calendarDays.slice(index * 7, index * 7 + 7),
  );

  const goToPreviousMonth = () => {
    setViewDate(
      (currentDate) =>
        new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1),
    );
  };

  const goToNextMonth = () => {
    setViewDate(
      (currentDate) =>
        new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1),
    );
  };

  useEffect(() => {
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
    const isMonthChange = activeMonthKey !== "" && activeMonthKey !== monthKey;

    if (!isInitialLoad && !isMonthChange) {
      return;
    }

    setIsLoading(true);

    let isActive = true;

    const loadCalendar = async () => {
      try {
        const res = await getCalendar(firstDayOfMonth);
        if (isActive) {
          setCalendarData(mergeStatusOverrides(Array.isArray(res) ? res : []));
          setIsLoading(false);
          setActiveMonthKey(monthKey);
          setIsInitialLoad(false);
        }
      } catch (error) {
        console.error("Failed to load calendar data", error);
        if (isActive) {
          setCalendarData([]);
          setIsLoading(false);
          setActiveMonthKey(monthKey);
          setIsInitialLoad(false);
        }
      }
    };

    loadCalendar();

    return () => {
      isActive = false;
    };
  }, [
    month,
    year,
    firstDayOfMonth,
    isInitialLoad,
    activeMonthKey,
    statusOverrides,
  ]);

  useEffect(() => {
    if (
      !refreshKey ||
      !statusOverrides ||
      Object.keys(statusOverrides).length === 0
    ) {
      return;
    }

    setCalendarData((previousData) => mergeStatusOverrides(previousData));
  }, [refreshKey, statusOverrides]);

  if (isLoading && isInitialLoad) {
    return (
      <Card style={styles.container}>
        <ActivityIndicator color={AppColors.accent} />
      </Card>
    );
  }

  return (
    <Card style={styles.container}>
      <View style={styles.heading}>
        <View>
          <Text style={styles.eyebrow}>CONSISTENCY</Text>
          <Text style={styles.monthTitle}>
            {viewDate.toLocaleDateString("en-US", { month: "long" })} {year}
          </Text>
        </View>
        <View style={styles.navigation}>
          <Pressable
            style={styles.navigationButton}
            onPress={goToPreviousMonth}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            hitSlop={6}
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={20}
              color={AppColors.text}
            />
          </Pressable>
          <Pressable
            style={styles.navigationButton}
            onPress={goToNextMonth}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            hitSlop={6}
          >
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={AppColors.text}
            />
          </Pressable>
        </View>
      </View>
      <View style={styles.grid}>
        <View style={styles.weekRow}>
          {days.map((day, index) => (
            <DayText day={day} key={index} />
          ))}
        </View>
        {weeks.map((week, weekIndex) => (
          <View style={styles.weekRow} key={weekIndex}>
            {week.map((day, dayIndex) => (
              <HabitBox
                key={`${weekIndex}-${dayIndex}`}
                day={day?.day ?? null}
                status={day?.status}
                isToday={day?.isToday}
                date={
                  day?.day
                    ? `${year}-${String(month + 1).padStart(2, "0")}-${String(day.day).padStart(2, "0")}`
                    : undefined
                }
                onPress={onDatePress}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <LegendItem color={AppColors.accent} label="Complete" />
        <LegendItem color={AppColors.accentSoft} label="In progress" outlined />
        <LegendItem color={AppColors.surfaceSoft} label="No activity" />
      </View>
    </Card>
  );
}

const DayText = ({ day }: { day: string }) => {
  return (
    <View style={styles.dayHeader}>
      <Text style={styles.dayHeaderText}>{day}</Text>
    </View>
  );
};

const LegendItem = ({
  color,
  label,
  outlined = false,
}: {
  color: string;
  label: string;
  outlined?: boolean;
}) => (
  <View style={styles.legendItem}>
    <View
      style={[
        styles.legendSwatch,
        { backgroundColor: color },
        outlined && styles.legendSwatchOutlined,
      ]}
    />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const HabitBox = ({
  day,
  status = "none",
  date,
  isToday = false,
  onPress,
}: {
  day?: number | null;
  status?: string;
  date?: string;
  isToday?: boolean;
  onPress?: (date: string) => void;
}) => {
  const isVisibleDay = day !== null && day !== undefined;
  const isComplete = status === "complete";
  const isPartial = status === "partial";

  return (
    <Pressable
      disabled={!isVisibleDay || !date || !onPress}
      onPress={() => date && onPress?.(date)}
      style={[
        styles.habitBox,
        isVisibleDay && styles.dayVisible,
        isVisibleDay && isComplete && styles.complete,
        isVisibleDay && isPartial && styles.partial,
        isToday && styles.today,
      ]}
      accessibilityRole={date && onPress ? "button" : undefined}
      accessibilityLabel={
        date
          ? `${date}, ${isComplete ? "complete" : isPartial ? "in progress" : "no activity"}`
          : undefined
      }
    >
      {isVisibleDay ? (
        <Text
          style={[
            styles.dayText,
            isComplete && styles.completeText,
            isPartial && styles.partialText,
          ]}
        >
          {day}
        </Text>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    padding: 18,
  },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 17,
  },
  eyebrow: {
    color: AppColors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  monthTitle: {
    color: AppColors.text,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
  },
  navigation: {
    flexDirection: "row",
    gap: 7,
  },
  navigationButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: AppColors.surfaceRaised,
    borderWidth: 1,
    borderColor: AppColors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    gap: 7,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 4,
  },
  dayHeader: {
    flex: 1,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  dayHeaderText: {
    color: AppColors.subtle,
    fontSize: 11,
    fontWeight: "600",
  },
  habitBox: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  dayVisible: {
    backgroundColor: AppColors.surfaceRaised,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  complete: {
    backgroundColor: AppColors.accent,
    borderColor: AppColors.accent,
  },
  partial: {
    backgroundColor: AppColors.accentSoft,
    borderColor: "#4A5545",
  },
  dayText: {
    color: AppColors.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  completeText: {
    color: AppColors.accentText,
  },
  partialText: {
    color: AppColors.accent,
  },
  today: {
    borderWidth: 1.5,
    borderColor: AppColors.accentStrong,
  },
  legend: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 17,
    gap: 6,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendSwatch: {
    width: 9,
    height: 9,
    borderRadius: 3,
  },
  legendSwatchOutlined: {
    borderWidth: 1,
    borderColor: "#4A5545",
  },
  legendText: {
    color: AppColors.subtle,
    fontSize: 10,
  },
});
