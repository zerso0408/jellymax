import type {
  BottomSheetModalProps,
  BottomSheetModal as SheetHandle,
} from "@gorhom/bottom-sheet";
import {
  type ComponentProps,
  forwardRef,
  type ReactNode,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  FlatList,
  Platform,
  ScrollView,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import { WebDialog } from "@/components/common/WebDialog";
import { SHEET_PADDING } from "@/constants/Values";
import { WEB_DIALOG_SHEET_MAX_WIDTH } from "@/constants/WebDialog";

const isWeb = Platform.OS === "web";

/**
 * @gorhom/bottom-sheet for the web build (metro.config.js, WEB_STAND_INS), and
 * the iPad's through packages/ipad/bottom-sheet.tsx. A sheet from the bottom
 * edge spans a whole desktop window, so every one opens as a dialog in the
 * middle instead, as high as its content.
 */
export const BottomSheetModal = forwardRef<
  Partial<SheetHandle>,
  BottomSheetModalProps
>(({ children, onChange, onDismiss, backgroundStyle }, ref) => {
  const [visible, setVisible] = useState(false);
  // Read before the next render: a caller answers onChange(-1) with another
  // dismiss(), which must find the sheet closed.
  const open = useRef(false);

  const present = () => {
    if (open.current) return;
    open.current = true;
    setVisible(true);
    onChange?.(0, 0, 0);
  };
  const dismiss = () => {
    if (!open.current) return;
    open.current = false;
    setVisible(false);
    onChange?.(-1, 0, 0);
    onDismiss?.();
  };
  useImperativeHandle(ref, () => ({ present, dismiss, close: dismiss }));

  if (!visible) return null;
  const { backgroundColor } = (StyleSheet.flatten(backgroundStyle as object) ??
    {}) as ViewStyle;
  return (
    <WebDialog
      onClose={dismiss}
      maxWidth={WEB_DIALOG_SHEET_MAX_WIDTH}
      // The content brings its own padding; this is the room of the handle.
      style={[
        { padding: 0, paddingTop: 12 },
        backgroundColor ? { backgroundColor } : null,
      ]}
    >
      {children as ReactNode}
    </WebDialog>
  );
});

/**
 * A sheet pads its sides by the insets of the page that opened it, read before
 * the dialog could take them away, and the settings' spare width comes as the
 * right one. The dialog meets neither edge: both sides get the smaller padding.
 * The bottom, on a phone often the inset alone, would be none at all.
 */
const dialogPadding = (style: StyleProp<ViewStyle>): ViewStyle => {
  const flat = StyleSheet.flatten(style) ?? {};
  const { paddingLeft, paddingRight, paddingBottom } = flat;
  if (typeof paddingLeft !== "number" || typeof paddingRight !== "number")
    return flat;
  const side = Math.min(paddingLeft, paddingRight);
  return {
    ...flat,
    paddingLeft: side,
    paddingRight: side,
    paddingBottom:
      typeof paddingBottom === "number"
        ? Math.max(SHEET_PADDING, paddingBottom)
        : paddingBottom,
  };
};

/** Scrolls in a window too low for it, where a phone's sheet would reach higher. */
export const BottomSheetView = ({
  style,
  ...props
}: ComponentProps<typeof View>) =>
  isWeb ? (
    <View
      style={[
        dialogPadding(style),
        { flexShrink: 1, overflow: "auto" } as unknown as ViewStyle,
      ]}
      {...props}
    />
  ) : (
    // A native view does not scroll by its style: a scroll view as high as
    // its content, which shrinks with the dialog.
    <ScrollView
      style={{ flexGrow: 0, flexShrink: 1 }}
      keyboardShouldPersistTaps='handled'
    >
      <View style={dialogPadding(style)} {...props} />
    </ScrollView>
  );

export const BottomSheetModalProvider = ({
  children,
}: {
  children?: ReactNode;
}) => children;

/** The dialog darkens the page itself. */
export const BottomSheetBackdrop = () => null;
export const BottomSheetScrollView = ({
  contentContainerStyle,
  ...props
}: ComponentProps<typeof ScrollView>) => (
  <ScrollView
    contentContainerStyle={dialogPadding(contentContainerStyle)}
    {...props}
  />
);
export const BottomSheetFlatList = FlatList;
export const BottomSheetTextInput = TextInput;
