import type { ComponentProps } from "react";
import { hasSwiftUI } from "@/utils/swiftUI";

// @expo/ui's SwiftUI views exist only where hasSwiftUI holds; a static import
// crashes the route tree on tvOS and on web at module load. Load them lazily.
const { Menu } = hasSwiftUI
  ? require("@expo/ui/swift-ui")
  : ({} as typeof import("@expo/ui/swift-ui"));

// UIMenu orders items by distance to the anchor, so a menu that opens upward
// lists them backwards. Built once, and only where SwiftUI menus render.
const fixedOrder = hasSwiftUI
  ? [require("@expo/ui/swift-ui/modifiers").menuOrder("fixed")]
  : [];

type MenuProps = ComponentProps<typeof import("@expo/ui/swift-ui").Menu>;

/**
 * The SwiftUI `Menu` from @expo/ui with its items kept in the order they are
 * given. Every SwiftUI menu in the app goes through this one, so the order
 * cannot be lost menu by menu again.
 */
export const FixedOrderMenu = ({ modifiers, ...props }: MenuProps) => (
  <Menu {...props} modifiers={[...fixedOrder, ...(modifiers ?? [])]} />
);
