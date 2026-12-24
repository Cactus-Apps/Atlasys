import { Image } from "expo-image";

export default function GithubIcon({
  size = 20,
  color = "#FFFFFF",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Image
      source={require("@/assets/svg/github.svg")}
      style={{ width: size, height: size, tintColor: color }}
      contentFit="contain"
    />
  );
}
