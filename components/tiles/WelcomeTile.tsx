import { AppColors } from "@/constants/theme";
import Card from "@/components/ui/Card";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";

export default function WelcomeTile() {
  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons
            name="sparkles"
            size={20}
            color={AppColors.accent}
          />
        </View>
        <View style={styles.content}>
          <Text style={styles.eyebrow}>YOUR FIRST DAY</Text>
          <Text style={styles.title}>A simple rhythm, built around you.</Text>
        </View>
      </View>

      <View style={styles.steps}>
        <WelcomeStep number="01" title="Check in" text="Share how yesterday felt and what today holds." />
        <WelcomeStep number="02" title="Take one step" text="Work through a realistic daily plan." />
        <WelcomeStep number="03" title="Adjust as you go" text="Your plan can change with your progress." />
      </View>

      <View style={styles.note}>
        <MaterialCommunityIcons
          name="clock-outline"
          size={16}
          color={AppColors.accent}
        />
        <Text style={styles.blurb}>Your first check-in opens tomorrow.</Text>
      </View>
    </Card>
  );
}

function WelcomeStep({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <View style={styles.step}>
      <Text style={styles.stepNumber}>{number}</Text>
      <View style={styles.stepCopy}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.surfaceRaised,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.accentSoft,
  },
  content: {
    flex: 1,
  },
  eyebrow: {
    color: AppColors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  title: {
    color: AppColors.text,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 22,
    marginTop: 4,
  },
  steps: {
    gap: 13,
    marginTop: 20,
  },
  step: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  stepNumber: {
    color: AppColors.accent,
    fontSize: 11,
    fontWeight: "700",
    paddingTop: 2,
  },
  stepCopy: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.text,
  },
  stepText: {
    fontSize: 13,
    color: AppColors.muted,
    lineHeight: 18,
    marginTop: 3,
  },
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    marginTop: 18,
    paddingTop: 14,
  },
  blurb: {
    fontSize: 13,
    color: AppColors.muted,
  },
});
