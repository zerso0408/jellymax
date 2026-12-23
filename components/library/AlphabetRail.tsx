import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type GestureResponderEvent,
  Platform,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { CARD_LAYOUTS } from "@/components/cards/CardData";
import { GlassSurface } from "@/components/common/GlassSurface";
import { Text } from "@/components/common/Text";
import { useHaptic } from "@/hooks/useHaptic";
import {
  ALPHABET,
  letterAtIndex,
  letterAtOffset,
  RAIL_MAGNIFY_SHIFT,
  railMagnification,
  railMarginToClear,
} from "@/utils/jellyfin/alphabetJump";

// The rail stands in the grid's side gutter, beside the artwork rather than
// on it.
const RAIL_WIDTH = CARD_LAYOUTS.portrait.contentInset;
const MAX_LETTER_HEIGHT = 18;
const MAX_RAIL_HEIGHT = ALPHABET.length * MAX_LETTER_HEIGHT;
const MAX_FONT_SIZE = 11;
const BUBBLE_SIZE = 64;
/** The bubble is glass on iOS, as the app's other floating controls. */
const usesGlass = Platform.OS === "ios";
const FALLBACK_FILL = "rgba(38,38,38,0.85)";
/** The bubble stands clear of the swollen letter beside it. */
const BUBBLE_GAP = RAIL_MAGNIFY_SHIFT + 14;
/** Soft and quick, as the iOS index swells and settles. */
const SWELL_SPRING = { damping: 18, stiffness: 260, mass: 0.6 };
const FOLLOW_SPRING = { damping: 26, stiffness: 520, mass: 0.4 };

interface Props {
  /** The letter the list is anchored at, if any. */
  active: string | null;
  onSelect: (letter: string) => void;
  /** Where the rail may stand: the screen edge it hugs and the bars it clears. */
  style?: StyleProp<ViewStyle>;
  /**
   * How much of the top of that area the list's header takes. The rail starts
   * below it: centred on a short screen, its first letters stood on the
   * filter chips.
   */
  clearTop?: number;
}

/**
 * The letter index down the side of a list sorted by name. Tap a letter, or
 * drag along the rail and let go on one.
 */
export const AlphabetRail: React.FC<Props> = ({
  active,
  onSelect,
  style,
  clearTop = 0,
}) => {
  const { t } = useTranslation();
  const [height, setHeight] = useState(0);
  const [areaHeight, setAreaHeight] = useState(0);
  // The letter under the finger. It only reaches the list on release: every
  // letter crossed on the way would otherwise refetch the library.
  const [scrubbed, setScrubbed] = useState<string | null>(null);

  // Where the rail starts on the page, taken as a touch lands on it. Every
  // later offset is measured from there: `locationY` cannot be trusted past
  // the first event, because Android reports it against whichever view the
  // finger has since drifted onto.
  const railTop = useRef(0);

  // Where the finger is on the rail, in letter slots, and how far the swell
  // under it has come up. Both run on the UI thread, sprung, so the letters
  // follow the finger smoothly and settle back when it lets go.
  const fingerSlot = useSharedValue(0);
  const swell = useSharedValue(0);

  // A light tick at each letter crossed, as the iOS index gives.
  const tick = useHaptic("selection");
  useEffect(() => {
    if (scrubbed) tick();
  }, [scrubbed, tick]);
  // The bubble keeps its letter while it fades out after the finger lifts.
  const shownLetter = useRef<string | null>(null);
  if (scrubbed) shownLetter.current = scrubbed;
  const slotHeight = height / ALPHABET.length;
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: swell.value,
    transform: [
      {
        translateY:
          (Math.min(Math.max(fingerSlot.value, 0), ALPHABET.length - 1) + 0.5) *
            slotHeight -
          BUBBLE_SIZE / 2,
      },
      { scale: 0.6 + 0.4 * swell.value },
    ],
  }));

  const letterUnder = (event: GestureResponderEvent) =>
    letterAtOffset(event.nativeEvent.pageY - railTop.current, height);
  const track = (event: GestureResponderEvent) => {
    if (height > 0) {
      const slot =
        ((event.nativeEvent.pageY - railTop.current) / height) *
          ALPHABET.length -
        0.5;
      fingerSlot.value = withSpring(slot, FOLLOW_SPRING);
    }
    setScrubbed(letterUnder(event));
  };
  const release = () => {
    swell.value = withSpring(0, SWELL_SPRING);
    setScrubbed(null);
  };

  const highlighted = scrubbed ?? active;
  // A short screen (a phone on its side) squeezes the letters, so they shrink
  // with their slot instead of running into each other.
  const fontSize = Math.min(
    MAX_FONT_SIZE,
    (height / ALPHABET.length) * 0.85 || MAX_FONT_SIZE,
  );

  return (
    <View
      pointerEvents='box-none'
      onLayout={(event) => setAreaHeight(event.nativeEvent.layout.height)}
      style={[
        { position: "absolute", width: RAIL_WIDTH, justifyContent: "center" },
        style,
      ]}
    >
      <View
        accessible
        accessibilityRole='adjustable'
        accessibilityLabel={t("library.jump_to_letter")}
        accessibilityValue={{ text: active ?? undefined }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => {
          const step = nativeEvent.actionName === "increment" ? 1 : -1;
          onSelect(letterAtIndex(ALPHABET.indexOf(active ?? "") + step));
        }}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          railTop.current =
            event.nativeEvent.pageY - event.nativeEvent.locationY;
          // The swell starts where the finger lands, not sliding in from A.
          fingerSlot.value =
            (event.nativeEvent.locationY / Math.max(height, 1)) *
              ALPHABET.length -
            0.5;
          swell.value = withSpring(1, SWELL_SPRING);
          track(event);
        }}
        onResponderMove={track}
        onResponderRelease={(event) => {
          release();
          onSelect(letterUnder(event));
        }}
        onResponderTerminate={release}
        style={{
          flexGrow: 1,
          maxHeight: MAX_RAIL_HEIGHT,
          marginTop: railMarginToClear(areaHeight, clearTop, MAX_RAIL_HEIGHT),
        }}
      >
        {/* The letters take no touches of their own, so an offset is always
            measured from the top of the rail. */}
        <View pointerEvents='none' style={{ flex: 1 }}>
          {ALPHABET.map((letter, index) => (
            <RailLetter
              key={letter}
              letter={letter}
              index={index}
              fontSize={fontSize}
              highlighted={letter === highlighted}
              fingerSlot={fingerSlot}
              swell={swell}
            />
          ))}
        </View>
        {/* Rides beside the finger, as a loupe over the letter it is on. */}
        <Animated.View
          pointerEvents='none'
          style={[
            {
              position: "absolute",
              top: 0,
              right: RAIL_WIDTH + BUBBLE_GAP,
              width: BUBBLE_SIZE,
              height: BUBBLE_SIZE,
              borderRadius: BUBBLE_SIZE / 2,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: "#000",
              shadowOpacity: 0.5,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 4 },
            },
            bubbleStyle,
          ]}
          testID='alphabet-rail-bubble'
        >
          <BubbleGlass
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: BUBBLE_SIZE / 2,
            }}
          />
          <Text style={{ fontSize: 30, fontWeight: "700", color: "#fff" }}>
            {shownLetter.current}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
};

/** The bubble's ground: glass on iOS, a dark tint elsewhere. */
const BubbleGlass: React.FC<{ style: StyleProp<ViewStyle> }> = ({ style }) =>
  usesGlass ? (
    <GlassSurface
      testID='alphabet-rail-bubble-glass'
      pointerEvents='none'
      style={[{ overflow: "hidden" }, style]}
    />
  ) : (
    <View
      testID='alphabet-rail-bubble-glass'
      pointerEvents='none'
      style={[
        {
          backgroundColor: FALLBACK_FILL,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.12)",
        },
        style,
      ]}
    />
  );

/** One letter of the rail, swelling as the finger nears it. */
const RailLetter = ({
  letter,
  index,
  fontSize,
  highlighted,
  fingerSlot,
  swell,
}: {
  letter: string;
  index: number;
  fontSize: number;
  highlighted: boolean;
  fingerSlot: SharedValue<number>;
  swell: SharedValue<number>;
}) => {
  const animatedStyle = useAnimatedStyle(() => {
    const { scale, shift } = railMagnification(index - fingerSlot.value);
    return {
      transform: [
        { translateX: -shift * swell.value },
        { scale: 1 + (scale - 1) * swell.value },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { flex: 1, alignItems: "center", justifyContent: "center" },
        animatedStyle,
      ]}
    >
      <Text
        style={{
          fontSize,
          fontWeight: highlighted ? "800" : "500",
          color: highlighted ? "#fff" : "#a3a3a3",
        }}
      >
        {letter}
      </Text>
    </Animated.View>
  );
};
