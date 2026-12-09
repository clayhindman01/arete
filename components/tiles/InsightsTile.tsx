import { AppColors } from "@/constants/theme";
import { StyleSheet, Text, View } from "react-native";
import Card from "../ui/Card";

export default function InsightsTile({
  aiSummary,
  title = "CHECK-IN RECAP",
}: {
  aiSummary: string;
  title?: string;
}) {
  return (
    <Card>
      <View style={styles.headerContainer}>
        <Text style={styles.titleText}>{title}</Text>
      </View>
      <Text style={styles.summary}>{aiSummary}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingBottom: 12,
  },
  titleText: {
    color: AppColors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  summary: {
    color: AppColors.text,
    fontSize: 14,
    lineHeight: 21,
  },
});
