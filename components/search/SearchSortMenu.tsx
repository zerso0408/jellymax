import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { FixedOrderMenu } from "@/components/common/FixedOrderMenu";
import { Text as RNText } from "@/components/common/Text";
import {
  type OptionGroup,
  PlatformDropdown,
} from "@/components/PlatformDropdown";
import type { SortOrder } from "@/components/search/searchSort";
import { Colors } from "@/constants/Colors";
import {
  SEARCH_SORT_BUTTON_WIDTH,
  SEARCH_TAB_ROW_HEIGHT,
} from "@/constants/Values";
import { hasSwiftUI } from "@/utils/swiftUI";

// @expo/ui's SwiftUI views exist only where hasSwiftUI holds; a static import
// crashes the route tree on tvOS and on web at module load. Load them lazily.
const { Button, Host, HStack, Image, Text } = hasSwiftUI
  ? (require("@expo/ui/swift-ui") as typeof import("@expo/ui/swift-ui"))
  : ({} as typeof import("@expo/ui/swift-ui"));
const { accessibilityLabel, buttonStyle, font } = hasSwiftUI
  ? (require("@expo/ui/swift-ui/modifiers") as typeof import("@expo/ui/swift-ui/modifiers"))
  : ({} as typeof import("@expo/ui/swift-ui/modifiers"));
// The Jetpack Compose views exist only in Android builds.
const compose =
  Platform.OS === "android" && !Platform.isTV
    ? (require("@expo/ui/jetpack-compose") as typeof import("@expo/ui/jetpack-compose"))
    : ({} as typeof import("@expo/ui/jetpack-compose"));

/** One sort the menu offers, its label already translated. */
export interface SearchSortOption<T extends string> {
  value: T;
  label: string;
}

interface SearchSortMenuProps<T extends string> {
  sorts: SearchSortOption<T>[];
  sort: T;
  onSort: (value: T) => void;
  /** Left out for a sort that has no direction, as relevance. */
  order?: SortOrder;
  onOrder: (value: SortOrder) => void;
  t: (key: string) => string;
  /**
   * In a screen's header, where iOS draws the glass round its buttons: the
   * button goes without its own.
   */
  inHeader?: boolean;
}

const orderOptions = ["asc", "desc"] as const;

/**
 * The Search screen's sort button and the menu it opens, for the Library and
 * the Discover results alike: the sorts, then the orders.
 */
export const SearchSortMenu = <T extends string>({
  sorts,
  sort,
  onSort,
  order,
  onOrder,
  t,
  inHeader = false,
}: SearchSortMenuProps<T>) => {
  const current = sorts.find((s) => s.value === sort);

  if (Platform.OS === "ios" && !Platform.isTV) {
    return (
      <Host
        matchContents={inHeader}
        style={
          inHeader
            ? { paddingHorizontal: 6 }
            : {
                justifyContent: "center",
                alignItems: "center",
                overflow: "visible",
                height: SEARCH_TAB_ROW_HEIGHT,
                width: SEARCH_SORT_BUTTON_WIDTH,
                marginLeft: "auto",
              }
        }
      >
        <FixedOrderMenu
          label={
            <Button
              modifiers={[
                buttonStyle(inHeader ? "plain" : "glass"),
                accessibilityLabel(t("library.filters.sort_by")),
              ]}
            >
              {/* Built like the Library and Discover buttons, a body-sized
                  label: the zero-width text gives the icon a line of text's
                  height, so the three stay the same height at any text size. */}
              <HStack spacing={0}>
                <Image
                  systemName='line.3.horizontal.decrease.circle'
                  modifiers={[font({ textStyle: "body" })]}
                />
                <Text modifiers={[font({ textStyle: "body" })]}>{"​"}</Text>
              </HStack>
            </Button>
          }
        >
          <FixedOrderMenu
            label={`${t("library.filters.sort_by")}: ${current?.label ?? ""}`}
          >
            {sorts.map((item) => (
              <Button
                key={item.value}
                label={item.label}
                systemImage={
                  item.value === sort ? "checkmark.circle.fill" : "circle"
                }
                onPress={() => onSort(item.value)}
              />
            ))}
          </FixedOrderMenu>
          {order && (
            <FixedOrderMenu
              label={`${t("library.filters.sort_order")}: ${t(
                `library.filters.${order}`,
              )}`}
            >
              {orderOptions.map((item) => (
                <Button
                  key={item}
                  label={t(`library.filters.${item}`)}
                  systemImage={
                    order === item ? "checkmark.circle.fill" : "circle"
                  }
                  onPress={() => onOrder(item)}
                />
              ))}
            </FixedOrderMenu>
          )}
        </FixedOrderMenu>
      </Host>
    );
  }

  if (Platform.OS === "web") {
    return (
      <WebSearchSortMenu
        sorts={sorts}
        sort={sort}
        onSort={onSort}
        order={order}
        onOrder={onOrder}
        t={t}
      />
    );
  }

  return (
    <AndroidSearchSortMenu
      sorts={sorts}
      sort={sort}
      onSort={onSort}
      order={order}
      onOrder={onOrder}
      t={t}
    />
  );
};

/**
 * One button and the menu it drops down, as on iOS: Material's own dropdown,
 * the sorts and then the orders, the current one of each marked.
 */
const AndroidSearchSortMenu = <T extends string>({
  sorts,
  sort,
  onSort,
  order,
  onOrder,
  t,
}: SearchSortMenuProps<T>) => {
  const [open, setOpen] = useState(false);
  const {
    HorizontalDivider,
    DropdownMenu,
    DropdownMenuItem,
    Host,
    RadioButton,
    RNHostView,
    Text,
  } = compose;

  const pick = (apply: () => void) => {
    setOpen(false);
    apply();
  };
  // A heading is an item that cannot be picked.
  const heading = (label: string) => (
    <DropdownMenuItem enabled={false}>
      <DropdownMenuItem.Text>
        <Text>{label}</Text>
      </DropdownMenuItem.Text>
    </DropdownMenuItem>
  );

  return (
    <Host
      matchContents
      colorScheme='dark'
      seedColor={Colors.primary}
      style={{ marginLeft: "auto" }}
    >
      <DropdownMenu expanded={open} onDismissRequest={() => setOpen(false)}>
        <DropdownMenu.Trigger>
          <RNHostView matchContents>
            <Pressable
              accessibilityRole='button'
              accessibilityLabel={t("library.filters.sort_by")}
              onPress={() => setOpen(true)}
            >
              <SortButtonFace />
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {heading(t("library.filters.sort_by"))}
          {sorts.map((item) => (
            <DropdownMenuItem
              key={item.value}
              onClick={() => pick(() => onSort(item.value))}
            >
              <DropdownMenuItem.LeadingIcon>
                <RadioButton selected={item.value === sort} />
              </DropdownMenuItem.LeadingIcon>
              <DropdownMenuItem.Text>
                <Text>{item.label}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
          {order && <HorizontalDivider />}
          {order && heading(t("library.filters.sort_order"))}
          {order &&
            orderOptions.map((item) => (
              <DropdownMenuItem
                key={item}
                onClick={() => pick(() => onOrder(item))}
              >
                <DropdownMenuItem.LeadingIcon>
                  <RadioButton selected={order === item} />
                </DropdownMenuItem.LeadingIcon>
                <DropdownMenuItem.Text>
                  <Text>{t(`library.filters.${item}`)}</Text>
                </DropdownMenuItem.Text>
              </DropdownMenuItem>
            ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
};

/**
 * The sort button's face on Android. Built like the Library and
 * Discover tags beside it: the icon sits in a line of their text, and the
 * spaces around it give that line their font's height, so the three share one
 * height.
 */
const SortButtonFace = () => (
  <View className='bg-accent-600 rounded-full px-2 py-1'>
    <RNText className='p-1'>
      {" "}
      <Ionicons name='filter' size={14} color='black' />{" "}
    </RNText>
  </View>
);

/**
 * On web, dark as the chips not picked beside it: filled with the accent,
 * which is white, it read as one more picked chip.
 */
const WebSortButtonFace = () => (
  <View
    testID='search-sort-face'
    className='bg-neutral-900 rounded-full px-3 py-2'
  >
    <Ionicons name='filter' size={18} color='white' />
  </View>
);

/**
 * The web has neither SwiftUI nor Compose: the same sorts and orders, through
 * the dropdown every other web menu uses.
 */
const WebSearchSortMenu = <T extends string>({
  sorts,
  sort,
  onSort,
  order,
  onOrder,
  t,
}: SearchSortMenuProps<T>) => {
  const groups = useMemo<OptionGroup[]>(
    () => [
      {
        title: t("library.filters.sort_by"),
        options: sorts.map((item) => ({
          type: "radio" as const,
          label: item.label,
          value: item.value,
          selected: item.value === sort,
          onPress: () => onSort(item.value),
        })),
      },
      ...(order
        ? [
            {
              title: t("library.filters.sort_order"),
              options: orderOptions.map((item) => ({
                type: "radio" as const,
                label: t(`library.filters.${item}`),
                value: item,
                selected: order === item,
                onPress: () => onOrder(item),
              })),
            },
          ]
        : []),
    ],
    [sorts, sort, onSort, order, onOrder, t],
  );

  return (
    <View style={{ marginLeft: "auto" }}>
      <PlatformDropdown
        groups={groups}
        trigger={<WebSortButtonFace />}
        accessibilityLabel={t("library.filters.sort_by")}
      />
    </View>
  );
};
