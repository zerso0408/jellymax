import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import {
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { Text } from "@/components/common/Text";
import { Colors, SheetColors } from "@/constants/Colors";
import {
  POPOVER_MENU_MAX_WIDTH,
  POPOVER_MENU_MIN_WIDTH,
} from "@/constants/PopoverMenu";
import {
  nextEnabledIndex,
  placePopover,
  type Rect,
} from "@/utils/popoverPlacement";

export type PopoverMenuItem = {
  label: string;
  onPress: () => void;
  /** A radio row's mark: the choice now made. */
  selected?: boolean;
  /** A toggle row: drawn as a check, on or off. */
  toggle?: boolean;
  destructive?: boolean;
  disabled?: boolean;
};

export type PopoverMenuSection = { title?: string; items: PopoverMenuItem[] };

export type PopoverMenuSpec = {
  /** What the menu opens from: an element's box, or the point of a click. */
  anchor: Rect;
  title?: string;
  message?: string;
  sections: PopoverMenuSection[];
  /** Called when the menu closes without a choice: Esc, or a click beside it. */
  onDismiss?: () => void;
};

// One menu at a time, as on a desktop: opening another replaces it.
let current: PopoverMenuSpec | null = null;
// Which menu is open: a new one starts over with its highlight and size.
let serial = 0;
const listeners = new Set<() => void>();
const publish = (next: PopoverMenuSpec | null) => {
  if (next) serial += 1;
  current = next;
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Opens a menu at `spec.anchor`, in place of any menu already open. */
export const openPopoverMenu = (spec: PopoverMenuSpec) => {
  current?.onDismiss?.();
  publish(spec);
};

/** Closes the open menu as if dismissed. */
export const closePopoverMenu = () => {
  const closing = current;
  publish(null);
  closing?.onDismiss?.();
};

/**
 * The menus `openPopoverMenu` opens. Rendered once, at the root, where a
 * pointer opens menus (web and the desktop app built from it).
 */
export const PopoverMenuHost = () => {
  const spec = useSyncExternalStore(subscribe, () => current);
  if (!spec) return null;
  return <OpenMenu key={serial} spec={spec} />;
};

const OpenMenu = ({ spec }: { spec: PopoverMenuSpec }) => {
  const { t } = useTranslation();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [highlighted, setHighlighted] = useState<number | undefined>();

  const rows = spec.sections.flatMap((section) => section.items);
  const disabled = rows.map((row) => !!row.disabled);

  const choose = useCallback((item: PopoverMenuItem) => {
    if (item.disabled) return;
    // Closed first: what the choice opens may open another menu.
    publish(null);
    item.onPress();
  }, []);

  // Arrows move through the rows, Enter takes one; the modal handles Esc.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setHighlighted((at) =>
          nextEnabledIndex(disabled, at, event.key === "ArrowDown" ? 1 : -1),
        );
      } else if (event.key === "Enter" && highlighted !== undefined) {
        event.preventDefault();
        choose(rows[highlighted]);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [disabled, highlighted, rows, choose]);

  const place = size
    ? placePopover(spec.anchor, size, {
        width: windowWidth,
        height: windowHeight,
      })
    : null;

  let index = -1;
  return (
    <Modal transparent visible onRequestClose={closePopoverMenu}>
      <Pressable
        accessibilityLabel={t("common.close")}
        onPress={closePopoverMenu}
        // A right click beside the menu closes it, not the browser's own.
        {...({
          onContextMenu: (event: MouseEvent) => {
            event.preventDefault();
            closePopoverMenu();
          },
        } as object)}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <View
        accessibilityRole='menu'
        onLayout={(event) => {
          if (size) return;
          const { width, height } = event.nativeEvent.layout;
          setSize({ width, height });
        }}
        style={{
          position: "absolute",
          left: place?.left ?? 0,
          top: place?.top ?? 0,
          // Measured once out of sight, then placed.
          opacity: place ? 1 : 0,
          minWidth: POPOVER_MENU_MIN_WIDTH,
          maxWidth: POPOVER_MENU_MAX_WIDTH,
          maxHeight: place?.maxHeight,
          backgroundColor: SheetColors.group,
          borderColor: SheetColors.separator,
          borderWidth: 1,
          borderRadius: 10,
          paddingVertical: 4,
          overflow: "hidden",
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
        }}
      >
        <ScrollView>
          {(spec.title || spec.message) && (
            <View className='px-3 pt-2 pb-1'>
              {spec.title ? (
                <Text className='text-xs font-semibold text-neutral-300'>
                  {spec.title}
                </Text>
              ) : null}
              {spec.message ? (
                <Text className='text-xs text-neutral-400 mt-0.5'>
                  {spec.message}
                </Text>
              ) : null}
            </View>
          )}
          {spec.sections.map((section, sectionIndex) => (
            <View
              // Sections never move while a menu is open.
              key={sectionIndex}
              style={
                sectionIndex > 0
                  ? {
                      borderTopWidth: 1,
                      borderTopColor: SheetColors.separator,
                      marginTop: 4,
                      paddingTop: 4,
                    }
                  : undefined
              }
            >
              {section.title ? (
                <Text className='px-3 pt-1 pb-1 text-xs text-neutral-400'>
                  {section.title}
                </Text>
              ) : null}
              {section.items.map((item) => {
                index += 1;
                const rowIndex = index;
                const marked = item.selected ?? false;
                const showsMark =
                  item.toggle || section.items.some((i) => i.selected != null);
                return (
                  <Pressable
                    key={`${rowIndex}-${item.label}`}
                    accessibilityRole='menuitem'
                    accessibilityState={{
                      disabled: item.disabled,
                      checked: showsMark ? marked : undefined,
                    }}
                    disabled={item.disabled}
                    onPress={() => choose(item)}
                    onHoverIn={() => setHighlighted(rowIndex)}
                    onHoverOut={() =>
                      setHighlighted((at) => (at === rowIndex ? undefined : at))
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      marginHorizontal: 4,
                      borderRadius: 6,
                      backgroundColor:
                        highlighted === rowIndex ? Colors.primary : undefined,
                      opacity: item.disabled ? 0.4 : 1,
                    }}
                  >
                    {showsMark && (
                      <View style={{ width: 22 }}>
                        {marked && (
                          <Ionicons name='checkmark' size={15} color='white' />
                        )}
                      </View>
                    )}
                    <Text
                      numberOfLines={1}
                      style={{
                        color:
                          item.destructive && highlighted !== rowIndex
                            ? Colors.live
                            : "white",
                        fontSize: 14,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
};
