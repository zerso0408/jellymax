import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { userAtom } from "@/utils/atoms/api";
import { type DayPart, dayPart } from "@/utils/greeting";

/** How often the greeting looks at the clock again, for an app left open. */
const CLOCK_CHECK_MS = 60_000;

/**
 * "Good evening, Max" as the page's large title, as the Apple TV and Music
 * apps greet. The header above keeps its buttons and drops "Home", which the
 * tab bar already says.
 */
export const HomeGreeting: React.FC = () => {
  const { t } = useTranslation();
  const user = useAtomValue(userAtom);
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = setInterval(
      () => setHour(new Date().getHours()),
      CLOCK_CHECK_MS,
    );
    return () => clearInterval(timer);
  }, []);

  const name = user?.Name?.trim() ?? "";
  // Whole sentences, so a language can put the name where it belongs. Late
  // at night the app says hello: "good night" is a goodbye.
  const greetings: Record<DayPart, string> = name
    ? {
        morning: t("home.greeting.morning", { name }),
        afternoon: t("home.greeting.afternoon", { name }),
        evening: t("home.greeting.evening", { name }),
        night: t("home.greeting.night", { name }),
      }
    : {
        morning: t("home.greeting.morning_alone"),
        afternoon: t("home.greeting.afternoon_alone"),
        evening: t("home.greeting.evening_alone"),
        night: t("home.greeting.night_alone"),
      };
  return (
    <View className='px-4 pb-3'>
      <Text
        testID='home-greeting'
        accessibilityRole='header'
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        className='text-3xl font-bold'
      >
        {greetings[dayPart(hour)]}
      </Text>
    </View>
  );
};
