import { Image } from "react-native";

export default function AspyrLogo({ size = 42 }: { size?: number }) {
  return (
    <Image
      source={require("@/assets/images/logo.png")}
      resizeMode="contain"
      accessibilityLabel="Aspyr logo"
      style={{ width: size, height: size }}
    />
  );
}
