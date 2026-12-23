import { Platform } from "react-native";
import { Colors } from "@/constants/Colors";
import {
  WEB_HEADER_HEIGHT,
  WEB_OVERLAY_BUTTON_ROOM,
  WEB_TAB_BAR_HEIGHT,
  WEB_TAB_BAR_TIGHT_BELOW,
  WEB_TAB_TIGHT_PADDING,
  WEB_TITLE_CLEARANCE,
} from "@/constants/WebHeader";

/**
 * What the browser draws on its own and React Native never styles: the focus
 * ring, shown in the app's accent for the keyboard only (a text field has its
 * caret), and the scroll bars,
 * thin and dark as the Mac's rather than a light gutter beside each row. The
 * router's tabs come with a fixed place of their own; here they are centred in
 * the header, and closer together in a small window, which the extra tabs would
 * otherwise fill up to the page's title; with both of them that is cut short.
 * Their class names carry a hash, hence the match on a part. Beside the app's
 * sidebar (AppSidebarFrame) there are none: the router's web tabs have no
 * `hidden`.
 *
 * The router hides a tab, and the page under an open one (`inert`), with
 * `display: none`, which takes every size in it to zero and back: each list
 * measured and drew itself again, on the way out and on the way in. Kept in
 * place under the open page, unpainted, it stays as it was; `content-visibility`
 * also spares it the layout when the window changes.
 */
export const WEB_DOCUMENT_CSS = `
:focus { outline: none; }
:focus-visible { outline: 2px solid ${Colors.primary}; outline-offset: 2px; }
input:focus-visible, textarea:focus-visible { outline: none; }
[role="tablist"][class*="navigationMenuRoot"] {
  top: ${(WEB_HEADER_HEIGHT - WEB_TAB_BAR_HEIGHT) / 2}px;
  height: ${WEB_TAB_BAR_HEIGHT}px;
  padding: 3px;
  max-width: 100vw;
  overflow-x: auto;
  scrollbar-width: none;
}
@media (max-width: ${WEB_TAB_BAR_TIGHT_BELOW}px) {
  [role="tablist"] [class*="navigationMenuTrigger"] {
    padding: 0 ${WEB_TAB_TIGHT_PADDING}px;
  }
  :not([data-app-sidebar]) > * > [class*="nativeTabsContainer"]:has([role="tab"]:nth-child(6)) h1 {
    max-width: max(80px, calc(50vw - ${WEB_TITLE_CLEARANCE}px));
  }
}
[data-app-sidebar] [role="tablist"][class*="navigationMenuRoot"] { display: none; }
[data-app-sidebar] { --header-start: ${WEB_OVERLAY_BUTTON_ROOM}px; }
[data-app-sidebar="hidden"] { --header-start: ${2 * WEB_OVERLAY_BUTTON_ROOM}px; }
[class*="nativeTabsContainer"] { position: relative; }
[role="tabpanel"][class*="tabContent"][data-state="inactive"] {
  position: absolute;
  inset: 0;
}
[role="tabpanel"][class*="tabContent"][data-state="inactive"],
div[inert][style*="display: none"] {
  display: flex !important;
  visibility: hidden;
  content-visibility: hidden;
  pointer-events: none;
}
* { scrollbar-width: thin; scrollbar-color: #4a4a4a transparent; }
`;

if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.dataset.app = "web-document";
  style.textContent = WEB_DOCUMENT_CSS;
  document.head.appendChild(style);
}
