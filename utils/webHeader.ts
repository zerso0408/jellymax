import { Platform } from "react-native";
import { WEB_HEADER_HEIGHT, WEB_HEADER_INSET } from "@/constants/WebHeader";
import { windowChromeInsets } from "@/utils/desktop/windowChrome";

const isWeb = Platform.OS === "web";

/**
 * The header's height on web, nothing on a device. A screen that sets its own
 * `headerStyle` replaces the stack's, so it spreads this into it; without it
 * that page's header is taller than the others and the tabs sit off its middle.
 */
export const webHeaderSize = isWeb ? { height: WEB_HEADER_HEIGHT } : undefined;

/**
 * Stack options for the web header: flat, black as the page, its buttons in
 * line with the content. The router's web header takes the container styles;
 * the native stack's types leave them out, since a device's bar has its own
 * margins. In the desktop app the window's own buttons come after the
 * header's.
 */
export const webHeaderOptions = isWeb
  ? {
      headerStyle: { ...webHeaderSize, backgroundColor: "black" },
      headerShadowVisible: false,
      // Beside the menu button of the put-away sidebar (utils/webStyles.ts).
      headerLeftContainerStyle: {
        paddingStart: `calc(${WEB_HEADER_INSET}px + var(--sidebar-toggle, 0px))`,
      },
      headerRightContainerStyle: {
        paddingEnd: WEB_HEADER_INSET + windowChromeInsets().right,
      },
    }
  : {};

/**
 * Header options without the back button, and with it again. The router's web
 * header ignores `headerBackVisible`; an empty left side stands in for it.
 */
export const hideBackOptions = {
  headerBackVisible: false,
  ...(isWeb && { headerLeft: () => null }),
};
export const showBackOptions = {
  headerBackVisible: true,
  ...(isWeb && { headerLeft: undefined }),
};
