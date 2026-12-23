import {
  type ActionSheetProps,
  useActionSheet as useLibraryActionSheet,
} from "@expo/react-native-action-sheet";
import { useCallback, useEffect } from "react";
import { Dimensions, Platform } from "react-native";
import { type EdgeInsets } from "react-native-safe-area-context";
import { openPopoverMenu } from "@/components/common/PopoverMenu";
import { Colors, SheetColors } from "@/constants/Colors";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  setMenuSheetOpen,
  takeMenuAnchor,
  takeMenuRect,
} from "@/utils/menuAnchor";
import { sideInsetPadding } from "@/utils/sideInsetPadding";

// The insets a sheet is padded with, read when it opens. One component keeps
// them: subscribed in the hook, every poster with an item menu rendered again
// each time the player hid or showed the system bars.
let currentInsets: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Keeps the insets `useActionSheet` pads with. Rendered once, in the root
 * layout, under the safe area provider expo-router puts around it.
 */
export const ActionSheetInsets = () => {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    currentInsets = insets;
  }, [insets]);
  return null;
};

/**
 * The library's hook, padded clear of the Android navigation bar it ignores:
 * below the sheet, and on the bar's side in landscape. It also supplies the
 * dark palette the library's Android sheet lacks.
 */
export const useActionSheet = (): ActionSheetProps => {
  const { showActionSheetWithOptions } = useLibraryActionSheet();

  const show = useCallback<ActionSheetProps["showActionSheetWithOptions"]>(
    (options, callback) => {
      if (Platform.OS === "web") {
        showAsPopover(options, callback);
        return;
      }
      setMenuSheetOpen(true);
      showActionSheetWithOptions(
        {
          ...options,
          // iPad and Mac draw the sheet as a popover: beside the card it was
          // opened from, where there is one.
          anchor: options.anchor ?? takeMenuAnchor(),
          containerStyle: {
            backgroundColor: SheetColors.background,
            paddingBottom: currentInsets.bottom,
            ...sideInsetPadding(currentInsets),
            ...options.containerStyle,
          },
          textStyle: { color: Colors.text, ...options.textStyle },
          titleTextStyle: {
            color: SheetColors.secondaryText,
            ...options.titleTextStyle,
          },
          messageTextStyle: {
            color: SheetColors.secondaryText,
            ...options.messageTextStyle,
          },
          // Colors.live is the app's red, used here for destructive rows.
          destructiveColor: options.destructiveColor ?? Colors.live,
        },
        (index) => {
          setMenuSheetOpen(false);
          return callback(index);
        },
      );
    },
    [showActionSheetWithOptions],
  );

  return { showActionSheetWithOptions: show };
};

type ShowArgs = Parameters<ActionSheetProps["showActionSheetWithOptions"]>;

/**
 * A pointer gets a menu at the card or the click it came from, not a sheet
 * across the bottom of the window. The cancel row is the click beside it.
 */
const showAsPopover = (options: ShowArgs[0], callback: ShowArgs[1]) => {
  const destructive = new Set(
    options.destructiveButtonIndex === undefined
      ? []
      : ([] as number[]).concat(options.destructiveButtonIndex),
  );
  const disabled = new Set(options.disabledButtonIndices ?? []);
  // biome-ignore lint/plugin/no-dimensions-window-in-ui: read when the menu opens, outside React
  const window = Dimensions.get("window");
  openPopoverMenu({
    anchor: takeMenuRect() ?? {
      x: window.width / 2,
      y: window.height / 3,
      width: 0,
      height: 0,
    },
    title: options.title,
    message: options.message,
    sections: [
      {
        items: options.options.flatMap((label, index) =>
          index === options.cancelButtonIndex
            ? []
            : [
                {
                  label,
                  destructive: destructive.has(index),
                  disabled: disabled.has(index),
                  onPress: () => callback(index),
                },
              ],
        ),
      },
    ],
    onDismiss: () => callback(options.cancelButtonIndex),
  });
};
