import { Platform } from "react-native";
import { Colors } from "@/constants/Colors";
import { WEB_HEADER_HEIGHT, WEB_TAB_BAR_HEIGHT } from "@/constants/WebHeader";

/**
 * What the browser draws on its own and React Native never styles: the focus
 * ring, shown in the app's accent for the keyboard only (a text field has its
 * caret), and the scroll bars,
 * thin and dark as the Mac's rather than a light gutter beside each row. The
 * router's tabs come with a fixed place of their own; here they are centred in
 * the header. Their class names carry a hash, hence the match on a part.
 */
export const WEB_DOCUMENT_CSS = `
:focus { outline: none; }
:focus-visible { outline: 2px solid ${Colors.primary}; outline-offset: 2px; }
input:focus-visible, textarea:focus-visible { outline: none; }
[role="tablist"][class*="navigationMenuRoot"] {
  top: ${(WEB_HEADER_HEIGHT - WEB_TAB_BAR_HEIGHT) / 2}px;
  height: ${WEB_TAB_BAR_HEIGHT}px;
  padding: 3px;
}
* { scrollbar-width: thin; scrollbar-color: #4a4a4a transparent; }
`;

if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.dataset.app = "web-document";
  style.textContent = WEB_DOCUMENT_CSS;
  document.head.appendChild(style);
}
