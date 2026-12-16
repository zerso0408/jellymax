import type React from "react";
import { useState } from "react";
import {
  findNodeHandle,
  Platform,
  TVFocusGuideView,
  type ViewInstance,
} from "react-native";

/**
 * Whether the focus engine can aim at the view: a guide given a destination
 * with no native view throws as it sets it, which outside a device (Jest,
 * whose views are not native) took the whole screen down.
 */
const isNativeView = (view: ViewInstance) => {
  try {
    return findNodeHandle(view) != null;
  } catch {
    return false;
  }
};

interface Props {
  /**
   * The row's last card, or a `TVRowEndTarget` around it: tvOS hands the
   * focus only to a view that can take it, a plain view around the card lost
   * the press.
   */
  destination: ViewInstance | null;
}

/**
 * Fills the room after a row's last card. The focus engine looks straight up
 * or down, so from a card of a longer row past this row's end it found
 * nothing and the press did nothing; landing here, it goes to the last card.
 *
 * Takes the room it is given: put it last in a row whose content stretches
 * across the row (a horizontal list's content container and footer with
 * `flexGrow: 1`). Where the cards fill the row it has no width and no effect.
 */
export const TVRowEndFocusGuide = ({ destination }: Props) => {
  if (!Platform.isTV || !destination || !isNativeView(destination)) {
    return null;
  }
  return (
    <TVFocusGuideView
      testID='tv-row-end-focus-guide'
      destinations={[destination]}
      style={{ flexGrow: 1, alignSelf: "stretch" }}
    />
  );
};

/**
 * Wraps a last card that the caller draws, so `TVRowEndFocusGuide` has a
 * destination that takes the focus: an autoFocus guide passes it on to the
 * card inside.
 */
export const TVRowEndTarget = ({
  onTarget,
  children,
}: {
  onTarget: (node: ViewInstance | null) => void;
  children: React.ReactNode;
}) => (
  <TVFocusGuideView
    autoFocus
    // The component forwards its ref; its typings leave it out.
    {...({ ref: onTarget } as object)}
  >
    {children}
  </TVFocusGuideView>
);

/**
 * A grid row's cards, the room after the last one sending the focus to it:
 * for a short last row, which a press down from a full row past its end
 * found nothing in. The last card hands its focusable view over through
 * `refSetter`, so the row keeps its cards as they are.
 */
export const TVRowCardsWithEnd = <T,>({
  items,
  render,
  withEnd = true,
}: {
  items: T[];
  /** Off for a row the cards fill, which has no room after them. */
  withEnd?: boolean;
  render: (
    item: T,
    refSetter?: (node: ViewInstance | null) => void,
  ) => React.ReactNode;
}) => {
  const [last, setLast] = useState<ViewInstance | null>(null);
  if (items.length === 0) return null;
  return (
    <>
      {items.map((item, index) =>
        render(
          item,
          withEnd && index === items.length - 1 ? setLast : undefined,
        ),
      )}
      {withEnd && <TVRowEndFocusGuide destination={last} />}
    </>
  );
};
