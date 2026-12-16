import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { Text } from "@/components/common/Text";
import { useSettings } from "@/utils/atoms/settings";
import { scaleSize } from "@/utils/scaleSize";

/** mpv lays its subtitles out on a 720 line high frame. */
const MPV_LAYOUT_HEIGHT = 720;
/** mpv's default subtitle size on that frame, at a scale of 1. */
const MPV_FONT_SIZE = 55;

const FONT_FAMILIES: Record<string, string | undefined> = {
  "sans-serif": Platform.select({
    ios: "Helvetica Neue",
    default: "sans-serif",
  }),
  serif: Platform.select({ ios: "Georgia", default: "serif" }),
  monospace: Platform.select({ ios: "Menlo", default: "monospace" }),
};

/**
 * The subtitle look set below it, drawn over a dark scene: the phone's
 * preview plays a clip through mpv, whose subtitles the Apple TV did not draw
 * in a view this small. Sized and placed as mpv places them on a full frame.
 */
export const TVSubtitlePreview: React.FC<{ width: number }> = ({ width }) => {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const height = (width * 9) / 16;
  const frame = height / MPV_LAYOUT_HEIGHT;

  const fontSize = MPV_FONT_SIZE * (settings.subtitleSize ?? 1) * frame;
  const margin = (settings.subtitleMarginY ?? 25) * frame;
  const alignY = settings.subtitleAlignY ?? "bottom";
  const alignX = settings.subtitleAlignX ?? "center";
  const opacity =
    Math.min(Math.max(settings.subtitleBackgroundOpacity ?? 60, 0), 100) / 100;
  const padding = (settings.subtitleBackgroundPadding ?? 8) * frame;

  return (
    <View
      style={{
        width,
        height,
        borderRadius: scaleSize(16),
        overflow: "hidden",
        justifyContent:
          alignY === "top"
            ? "flex-start"
            : alignY === "center"
              ? "center"
              : "flex-end",
        alignItems:
          alignX === "left"
            ? "flex-start"
            : alignX === "right"
              ? "flex-end"
              : "center",
        paddingVertical: margin,
        paddingHorizontal: margin * 2,
      }}
    >
      <LinearGradient
        colors={["#1e3a5f", "#4a3b6b", "#c56f4a"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ position: "absolute", inset: 0 }}
      />
      <Text
        testID='tv-subtitle-preview-text'
        style={{
          fontSize,
          lineHeight: fontSize * 1.2,
          color: settings.subtitleColor ?? "#FFFFFF",
          fontFamily: FONT_FAMILIES[settings.subtitleFont],
          textAlign: alignX,
          paddingHorizontal: settings.subtitleBackground ? padding * 2 : 0,
          paddingVertical: settings.subtitleBackground ? padding : 0,
          backgroundColor: settings.subtitleBackground
            ? `rgba(0,0,0,${opacity})`
            : "transparent",
          textShadowColor: settings.subtitleBackground
            ? "transparent"
            : "rgba(0,0,0,0.9)",
          textShadowRadius: settings.subtitleBackground ? 0 : 4,
        }}
      >
        {t("home.settings.subtitles.preview_sample")}
      </Text>
    </View>
  );
};
