import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Text, View } from "react-native";
import { AppColors } from "@/constants/theme";
import Card from "../ui/Card";

export default function StreakTile({ value = 0 }: { value?: number }) {
  return (
    <Card
      style={{
        flex: 1,
        display: "flex",
        justifyContent: "flex-start",
        gap: 5,
      }}
    >
      <Text
        style={{
          color: AppColors.subtle,
          fontSize: 10,
          fontWeight: "700",
          letterSpacing: 1.5,
        }}
      >
        CONSISTENCY
      </Text>
      <View
        style={{
          display: "flex",
          flexDirection: "row",
          gap: 7,
          justifyContent: "flex-start",
          alignItems: "center",
          paddingTop: 8,
        }}
      >
        <MaterialCommunityIcons
          name="fire"
          size={20}
          color={AppColors.accent}
        />
        <Text
          style={{
            color: AppColors.text,
            fontSize: 26,
            fontWeight: "bold",
          }}
        >
          {value}
        </Text>
        <Text style={{ color: AppColors.muted, fontSize: 12 }}>days</Text>
      </View>
    </Card>
  );
}
