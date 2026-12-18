import { ScrollView, type ScrollViewProps, View } from "react-native";

/**
 * The scroll view of a TV page that pads itself clear of the tab bar. The
 * native tabs look for a page's scroll view and inset it by the bar's height
 * as well, whatever it asks for, which left a hole as tall as the bar over the
 * page. They follow first children only, so an empty view in front keeps this
 * one out of their reach.
 */
export const TVPageScrollView: React.FC<ScrollViewProps> = (props) => (
  <View style={{ flex: 1 }}>
    <View collapsable={false} />
    <ScrollView contentInsetAdjustmentBehavior='never' {...props} />
  </View>
);
