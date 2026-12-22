import { Platform } from "react-native";
import { Colors } from "@/constants/Colors";

/**
 * What the browser draws on its own and React Native never styles: the focus
 * ring, shown in the app's accent for the keyboard only (a text field has its
 * caret), and the scroll bars,
 * thin and dark as the Mac's rather than a light gutter beside each row.
 */
export const WEB_DOCUMENT_CSS = `
:focus { outline: none; }
:focus-visible { outline: 2px solid ${Colors.primary}; outline-offset: 2px; }
input:focus-visible, textarea:focus-visible { outline: none; }
* { scrollbar-width: thin; scrollbar-color: #4a4a4a transparent; }
`;

if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.dataset.app = "web-document";
  style.textContent = WEB_DOCUMENT_CSS;
  document.head.appendChild(style);
}
