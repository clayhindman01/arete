import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";
import { AppColors } from "@/constants/theme";
import Card from "../ui/Card";

export default function EverythingCompletedTile() {
  return (
    <Card style={styles.card}>
      <View style={styles.container}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons
            name="check"
            color={AppColors.accentText}
            size={22}
          />
        </View>
        <View style={styles.copy}>
          <Text style={styles.titleText}>You showed up for yourself.</Text>
          <Text style={styles.subText}>
            Today's plan is complete. Let that be enough for today.
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.accentSoft,
    borderColor: "#3D4539",
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: AppColors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
  },
  titleText: {
    color: AppColors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  subText: {
    color: AppColors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
});
