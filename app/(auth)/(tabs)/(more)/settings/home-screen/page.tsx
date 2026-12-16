import { Platform, ScrollView, View } from "react-native";
import { HomeDisplaySettings } from "@/components/settings/HomeDisplaySettings";
import { HomeScreenSettings } from "@/components/settings/HomeScreenSettings";
import { useHomeScreenSections } from "@/hooks/useHomeScreenSections";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

export default function HomeScreenSettingsPage() {
  const insets = useSafeAreaInsets();
  // The rows editor needs Home Screen Sections; without it the app's own rows have switches.
  const { sections } = useHomeScreenSections();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <View
        className='p-4 flex flex-col'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        <HomeDisplaySettings appRows={sections === null} />
        {sections !== null && <HomeScreenSettings />}
        <View className='h-24' />
      </View>
    </ScrollView>
  );
}
