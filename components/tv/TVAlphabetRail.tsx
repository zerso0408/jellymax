import { BlurView } from "expo-blur";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { GlassSurface } from "@/components/common/GlassSurface";
import { Text } from "@/components/common/Text";
import { TV_ALPHABET_RAIL_DELAY_MS } from "@/constants/LibraryOverview";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { ALPHABET } from "@/utils/jellyfin/alphabetJump";
import { scaleSize } from "@/utils/scaleSize";
import { useTVFocusAnimation } from "./hooks/useTVFocusAnimation";
import { tvUsesGlass } from "./TVGlass";

/** The rail's width beside the grid. */
export const TV_ALPHABET_RAIL_WIDTH = scaleSize(64);
const LETTER_SIZE = scaleSize(44);
const MIN_LETTER_HEIGHT = scaleSize(28);
// The focused letter, large beside the rail, in the room the grid leaves.
const PREVIEW_SIZE = scaleSize(160);
const PREVIEW_RADIUS = scaleSize(36);
const PREVIEW_TYPE_SCALE = 2.6;
const PREVIEW_GAP = scaleSize(12);
const PREVIEW_FADE_IN_MS = 140;
const PREVIEW_FADE_OUT_MS = 220;
/**
 * How long the large letter stays after a letter loses the focus: moving to
 * the next one blurs it before the next takes the focus.
 */
const PREVIEW_HIDE_DELAY_MS = 80;

const Letter: React.FC<{
  letter: string;
  active: boolean;
  height: number;
  onFocus: () => void;
  onBlur: () => void;
  onPress: () => void;
}> = ({ letter, active, height, onFocus, onBlur, onPress }) => {
  const typography = useScaledTVTypography();
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount: 1.25, duration: 100, onFocus, onBlur });

  return (
    <Pressable
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      accessibilityLabel={letter}
      style={{ height, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View
        style={[
          animatedStyle,
          {
            width: LETTER_SIZE,
            height: Math.min(LETTER_SIZE, height),
            borderRadius: LETTER_SIZE / 2,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: focused ? "#FFFFFF" : "transparent",
          },
        ]}
      >
        <Text
          style={{
            fontSize: typography.callout,
            fontWeight: focused || active ? "700" : "500",
            color: focused
              ? "#000000"
              : active
                ? "#FFFFFF"
                : "rgba(255,255,255,0.5)",
          }}
        >
          {letter}
        </Text>
      </Animated.View>
    </Pressable>
  );
};

/**
 * The focused letter, large in a frosted tile beside the rail, as iOS shows
 * the letter under the finger on a list's index. It fades and grows in,
 * glides to each new letter's row, and fades out once the rail lets go.
 */
const RailPreview: React.FC<{
  letter: string | null;
  top: number;
  fontSize: number;
}> = ({ letter, top, fontSize }) => {
  // The last letter shown stays drawn while the tile fades out.
  const [shown, setShown] = useState<string | null>(letter);
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;
  const translateY = useRef(new Animated.Value(top)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const visible = letter !== null;
  const wasVisible = useRef(false);
  // Without a letter there is no row to stand by: the tile keeps its place
  // while it fades out.
  const topRef = useRef(top);
  if (visible) topRef.current = top;

  useEffect(() => {
    if (visible) setShown(letter);
  }, [visible, letter]);

  useEffect(() => {
    if (visible && !wasVisible.current) {
      // It appears where the letter is, rather than gliding there.
      translateY.setValue(topRef.current);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: PREVIEW_FADE_IN_MS,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          damping: 14,
          stiffness: 260,
          mass: 0.8,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (!visible && wasVisible.current) {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: PREVIEW_FADE_OUT_MS,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.9,
          duration: PREVIEW_FADE_OUT_MS,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
      // Gone once it has faded out; drawn again by the next letter.
      const timer = setTimeout(() => setShown(null), PREVIEW_FADE_OUT_MS);
      wasVisible.current = visible;
      return () => clearTimeout(timer);
    }
    wasVisible.current = visible;
  }, [visible, opacity, scale, translateY]);

  useEffect(() => {
    if (!visible) return;
    Animated.spring(translateY, {
      toValue: top,
      damping: 20,
      stiffness: 300,
      useNativeDriver: true,
    }).start();
    // A small beat on each new letter, as the index answers a finger.
    pop.setValue(0.88);
    Animated.spring(pop, {
      toValue: 1,
      damping: 10,
      stiffness: 380,
      useNativeDriver: true,
    }).start();
  }, [visible, letter, top, translateY, pop]);

  if (!shown) return null;
  const shownLetter = (
    <Animated.Text
      style={{
        fontSize,
        fontWeight: "600",
        color: "#E5E5E5",
        transform: [{ scale: pop }],
      }}
    >
      {shown}
    </Animated.Text>
  );

  return (
    <Animated.View
      testID='alphabet-rail-preview'
      pointerEvents='none'
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      style={{
        position: "absolute",
        right: TV_ALPHABET_RAIL_WIDTH + PREVIEW_GAP,
        top: 0,
        width: PREVIEW_SIZE,
        height: PREVIEW_SIZE,
        opacity,
        transform: [{ translateY }, { scale }],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: scaleSize(12) },
        shadowOpacity: 0.4,
        shadowRadius: scaleSize(28),
      }}
    >
      {/* The bubble is glass on Apple TV, as on the phone. */}
      {tvUsesGlass ? (
        <GlassSurface
          testID='tv-alphabet-bubble-glass'
          style={{
            flex: 1,
            borderRadius: PREVIEW_RADIUS,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {shownLetter}
        </GlassSurface>
      ) : (
        <BlurView
          intensity={60}
          tint='dark'
          style={{
            flex: 1,
            borderRadius: PREVIEW_RADIUS,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.10)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.16)",
          }}
        >
          {shownLetter}
        </BlurView>
      )}
    </Animated.View>
  );
};

interface Props {
  /** The letter the grid starts at, if any. */
  active: string | null;
  onSelect: (letter: string) => void;
  /** The height the rail spreads its letters over. */
  height: number;
}

/**
 * The letter index down the right of a TV grid sorted by name. Swipe along
 * it: the grid follows the letter the focus rests on, or select one to go
 * there at once.
 */
export const TVAlphabetRail: React.FC<Props> = ({
  active,
  onSelect,
  height,
}) => {
  const typography = useScaledTVTypography();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [focusedLetter, setFocusedLetter] = useState<string | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hideTimer.current), []);
  const letterHeight = Math.max(
    MIN_LETTER_HEIGHT,
    Math.min(LETTER_SIZE, height / ALPHABET.length),
  );

  // The letters are centred in the rail, so the large one is placed by the
  // focused letter's row from there.
  const lettersTop = (height - letterHeight * ALPHABET.length) / 2;
  const focusedIndex = focusedLetter ? ALPHABET.indexOf(focusedLetter) : -1;
  const previewTop = Math.min(
    Math.max(
      lettersTop +
        focusedIndex * letterHeight +
        letterHeight / 2 -
        PREVIEW_SIZE / 2,
      0,
    ),
    height - PREVIEW_SIZE,
  );

  const settle = (letter: string) => {
    clearTimeout(hideTimer.current);
    setFocusedLetter(letter);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (letter !== active) onSelect(letter);
    }, TV_ALPHABET_RAIL_DELAY_MS);
  };

  return (
    <View
      style={{
        width: TV_ALPHABET_RAIL_WIDTH,
        height,
        justifyContent: "center",
      }}
    >
      <RailPreview
        letter={focusedLetter}
        top={previewTop}
        fontSize={typography.title * PREVIEW_TYPE_SCALE}
      />
      {ALPHABET.map((letter) => (
        <Letter
          key={letter}
          letter={letter}
          active={letter === active}
          height={letterHeight}
          onFocus={() => settle(letter)}
          onBlur={() => {
            clearTimeout(timer.current);
            clearTimeout(hideTimer.current);
            hideTimer.current = setTimeout(
              () => setFocusedLetter(null),
              PREVIEW_HIDE_DELAY_MS,
            );
          }}
          onPress={() => {
            clearTimeout(timer.current);
            onSelect(letter);
          }}
        />
      ))}
    </View>
  );
};
