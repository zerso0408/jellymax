import type { PropsWithChildren } from "react";
import { Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

/** The scrolling frame of a server page, as the settings pages have it. */
export const ServerAdminScroll: React.FC<PropsWithChildren> = ({
  children,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps='handled'
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingBottom: insets.bottom + 20,
      }}
    >
      <View
        className='p-4 flex flex-col gap-y-4'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        {children}
      </View>
    </ScrollView>
  );
};
