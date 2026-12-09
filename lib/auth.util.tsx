import { Text, View } from "react-native";
import { AppColors } from "@/constants/theme";

export const handleError = (error: ErrorType) => {
  return {
    error: error.error,
    message: error.message,
  } as ErrorType;
};

export interface ErrorType {
  error: string;
  message: string;
}

export const ErrorComponent = ({ label }: { label: string }) => {
  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: "#321D1B",
        borderColor: "#68403B",
        borderWidth: 1,
        marginVertical: 8,
        padding: 13,
        borderRadius: 14,
      }}
    >
      <Text style={{ color: AppColors.danger, fontSize: 13, lineHeight: 19 }}>
        {label}
      </Text>
    </View>
  );
};
