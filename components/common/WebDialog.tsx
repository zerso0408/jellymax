import type React from "react";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { SheetColors } from "@/constants/Colors";
import { WEB_DIALOG_MAX_WIDTH } from "@/constants/WebDialog";

// The dialog touches no edge of the window. It would otherwise take over those
// of the page that opened it: the settings' spare width comes as one.
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

interface Props {
  /** Esc, or a click beside the dialog. */
  onClose: () => void;
  /** Read out at once, for a dialog that asks or tells something. */
  alert?: boolean;
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * A small window in the middle of the page, for the browser, the desktop app
 * and the iPad's sheets (packages/ipad/bottom-sheet.tsx). A sheet from the bottom edge, which a phone shows, spans the whole
 * width of a large window.
 */
export const WebDialog: React.FC<Props> = ({
  onClose,
  alert,
  maxWidth = WEB_DIALOG_MAX_WIDTH,
  style,
  children,
}) => {
  const { t } = useTranslation();
  return (
    <Modal transparent visible onRequestClose={onClose}>
      <Pressable
        accessibilityLabel={t("common.close")}
        onPress={onClose}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "rgba(0, 0, 0, 0.55)",
        }}
      />
      {/* On the iPad the keyboard comes up over the window's lower half: the
          dialog moves up out of its way. */}
      <KeyboardAvoidingView
        pointerEvents='box-none'
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          accessibilityRole={alert ? "alert" : undefined}
          style={[
            {
              width: "100%",
              maxWidth,
              maxHeight: "100%",
              overflow: "hidden",
              backgroundColor: SheetColors.group,
              borderColor: SheetColors.separator,
              borderWidth: 1,
              borderRadius: 14,
              padding: 20,
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.5)",
            },
            style,
          ]}
        >
          <SafeAreaInsetsContext.Provider value={NO_INSETS}>
            {children}
          </SafeAreaInsetsContext.Provider>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
