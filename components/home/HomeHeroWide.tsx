import { Ionicons } from "@expo/vector-icons";
import RNMaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import {
  type OptionGroup,
  PlatformDropdown,
} from "@/components/PlatformDropdown";
import { Colors } from "@/constants/Colors";
import { HERO_AUTO_ADVANCE_MS } from "@/constants/HomeLayout";
import { WEB_TOP_SHADE_COLORS } from "@/constants/WebHeader";
import { usePaneWidth } from "@/hooks/useSidebarPane";
import type { HeroCarouselFilterSection, HeroCarouselItem } from "@/modules";

/** The hero's label and filter button: the system's glass on iOS 26. */
const HeroSurface: React.FC<
  React.ComponentProps<typeof View> & { interactive?: boolean }
> = ({ interactive, ...props }) =>
  hasLiquidGlass ? (
    <GlassSurface interactive={interactive} {...props} />
  ) : (
    <View {...props} />
  );

/** The hero's height against the window width, as the TV hero's backdrop. */
const HEIGHT_RATIO = 0.5;
/** Never more of the window's height than this, for a landscape window. */
const MAX_HEIGHT_SHARE = 0.5;

/**
 * Narrower than this, a phone held upright, the hero stands taller than wide
 * and its text runs across the whole slide: half the width would leave a
 * backdrop strip with no room for the logo and the overview.
 */
export const HERO_COMPACT_MAX_WIDTH = 600;
/** The phone's hero height against its width. */
const COMPACT_HEIGHT_RATIO = 1.2;
/** Never more of a phone's height than this, so the rows below still show. */
const COMPACT_MAX_HEIGHT_SHARE = 0.62;

/** Sizes of the slide's text block, wide (iPad, Mac) and compact (phone). */
const LAYOUT = {
  wide: {
    inset: 32,
    logoHeight: 96,
    titleSize: 40,
    subtitleSize: 18,
    metaSize: 15,
    overviewSize: 16,
    overviewLines: 3,
  },
  compact: {
    inset: 20,
    logoHeight: 64,
    titleSize: 30,
    subtitleSize: 16,
    metaSize: 13,
    overviewSize: 14,
    overviewLines: 3,
  },
} as const;

type Layout = (typeof LAYOUT)[keyof typeof LAYOUT];

// Its class typings predate React 19's JSX types, which refuse the class.
const MaskedView = RNMaskedView as unknown as React.ComponentType<
  ViewProps & { maskElement: React.ReactElement }
>;

/**
 * Fades what it holds out at its foot. The masked view's web version draws the
 * mask itself in place of what it masks: a black box over the hero, with no
 * picture. A browser masks with CSS.
 */
const FadedFoot: React.FC<{
  /** Where the fade starts and where it is through, as shares of the height. */
  from: number;
  to: number;
  children: React.ReactNode;
}> = ({ from, to, children }) => {
  if (Platform.OS === "web") {
    const maskImage = `linear-gradient(to bottom, #000 ${from * 100}%, transparent ${to * 100}%)`;
    return (
      <View
        testID='hero-picture'
        style={{ position: "absolute", inset: 0, maskImage } as ViewStyle}
      >
        {children}
      </View>
    );
  }
  return (
    <MaskedView
      style={{ position: "absolute", inset: 0 }}
      maskElement={
        <LinearGradient
          colors={["#000000", "#000000", "transparent"]}
          locations={[0, from, to]}
          style={{ flex: 1 }}
        />
      }
    >
      {children}
    </MaskedView>
  );
};

/** How far the top shade reaches below the room the hero bleeds under. */
const TOP_SHADE_EXTRA = 90;
/**
 * How far the ambient backdrop reaches below the hero, where it has faded to
 * the page's black: behind the first rows.
 */
const AMBIENT_EXTRA = 520;
/** How long the ambient backdrop takes to change to the next slide's. */
const AMBIENT_TRANSITION_MS = 600;
/** How much the ambient backdrop blurs its picture. */
const AMBIENT_BLUR_RADIUS = 60;

/**
 * The current slide's picture behind the hero and the top of the page,
 * blurred and darkened, fading to black below: the page takes the colours of
 * the title shown, as the Apple TV app does. It changes with the slide.
 */
const HeroAmbient: React.FC<{
  uri?: string | null;
  width: number;
  slideHeight: number;
}> = ({ uri, width, slideHeight }) => {
  const height = slideHeight + AMBIENT_EXTRA;
  return (
    <View
      pointerEvents='none'
      testID='hero-ambient'
      style={{ position: "absolute", top: 0, left: 0, width, height }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ position: "absolute", inset: 0 }}
          contentFit='cover'
          blurRadius={AMBIENT_BLUR_RADIUS}
          transition={AMBIENT_TRANSITION_MS}
          cachePolicy='memory-disk'
        />
      ) : null}
      <LinearGradient
        colors={["rgba(0,0,0,0.35)", "rgba(0,0,0,0.6)", "#000000"]}
        locations={[0, slideHeight / height, 1]}
        style={{ position: "absolute", inset: 0 }}
      />
    </View>
  );
};

/** The hero's height for a window, compact or wide. */
export const heroWideHeight = (width: number, windowHeight: number) =>
  Math.round(
    width < HERO_COMPACT_MAX_WIDTH
      ? Math.min(
          width * COMPACT_HEIGHT_RATIO,
          windowHeight * COMPACT_MAX_HEIGHT_SHARE,
        )
      : Math.min(width * HEIGHT_RATIO, windowHeight * MAX_HEIGHT_SHARE),
  );

/** The native card's SF Symbols, as Ionicons. */
const LABEL_ICONS: Record<
  string,
  React.ComponentProps<typeof Ionicons>["name"]
> = {
  "play.fill": "play",
  "forward.fill": "play-forward",
  sparkles: "sparkles",
};

const HeroSlide: React.FC<{
  item: HeroCarouselItem;
  width: number;
  /**
   * The width the picture is drawn at, the window's, whatever the slide's,
   * cut at its right: it stays put while the sidebar comes and goes, where a
   * cut around the middle moved it at the end of the slide. A picture resized
   * with the iPad's sidebar redrew its mask and decoded again, every slide,
   * and held the screen for the whole slide of the sidebar.
   */
  canvasWidth: number;
  height: number;
  layout: Layout;
  compact: boolean;
  bleedTop: number;
  onPress: (id: string) => void;
  action?: React.ReactNode;
}> = ({
  item,
  width,
  canvasWidth,
  height,
  layout,
  compact,
  bleedTop,
  onPress,
  action,
}) => (
  <Pressable
    // On web the role makes it a <button>, which cannot hold the action's.
    accessibilityRole={Platform.OS === "web" && action ? undefined : "button"}
    accessibilityLabel={item.title}
    onPress={() => onPress(item.id)}
    style={{ width, height, overflow: "hidden" }}
  >
    {/* The picture fades out at its foot into the ambient backdrop behind
        the hero (HeroAmbient), which carries its colours on down the page:
        no edge where the slide ends. */}
    <View
      testID='hero-canvas'
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        width: canvasWidth,
      }}
    >
      <FadedFoot from={compact ? 0.5 : 0.62} to={compact ? 0.92 : 1}>
        {item.backdropUrl ? (
          <Image
            source={{ uri: item.backdropUrl }}
            style={{ position: "absolute", inset: 0 }}
            contentFit='cover'
            cachePolicy='memory-disk'
          />
        ) : null}
        {compact ? null : (
          // Dark to the left, where the text sits, as on TV; faded with the
          // picture, so it leaves no band at the foot either.
          <LinearGradient
            colors={["rgba(0,0,0,0.85)", "rgba(0,0,0,0.35)", "transparent"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.75, y: 0.5 }}
            style={{ position: "absolute", inset: 0 }}
          />
        )}
      </FadedFoot>
    </View>
    {/* Dark behind the header's buttons over the top. The web's header is
        solid black, and the picture comes out of it with no edge. */}
    {bleedTop > 0 || Platform.OS === "web" ? (
      <LinearGradient
        testID='hero-top-shade'
        colors={
          Platform.OS === "web"
            ? WEB_TOP_SHADE_COLORS
            : ["rgba(0,0,0,0.6)", "transparent"]
        }
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: bleedTop + TOP_SHADE_EXTRA,
        }}
      />
    ) : null}
    <View
      style={{
        position: "absolute",
        left: layout.inset,
        bottom: layout.inset,
        width: compact ? width - layout.inset * 2 : Math.min(width * 0.55, 620),
        gap: compact ? 8 : 10,
      }}
    >
      {item.label ? (
        <HeroSurface
          style={{
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "flex-start",
            gap: 6,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: hasLiquidGlass
              ? undefined
              : "rgba(255,255,255,0.15)",
          }}
        >
          {item.labelIcon && LABEL_ICONS[item.labelIcon] ? (
            <Ionicons
              name={LABEL_ICONS[item.labelIcon]}
              size={12}
              color='#FFFFFF'
            />
          ) : null}
          <Text
            style={{
              fontSize: 12,
              fontWeight: "700",
              letterSpacing: 0.6,
              textTransform: "uppercase",
            }}
          >
            {item.label}
          </Text>
        </HeroSurface>
      ) : null}
      {item.logoUrl ? (
        <Image
          source={{ uri: item.logoUrl }}
          style={{ width: compact ? "75%" : "70%", height: layout.logoHeight }}
          contentFit='contain'
          contentPosition='left'
          accessibilityLabel={item.title}
        />
      ) : (
        <Text
          numberOfLines={2}
          style={{
            fontSize: layout.titleSize,
            fontWeight: "800",
            lineHeight: layout.titleSize * 1.1,
          }}
        >
          {item.title}
        </Text>
      )}
      {item.subtitle ? (
        <Text
          style={{ fontSize: layout.subtitleSize, fontWeight: "600" }}
          numberOfLines={1}
        >
          {item.subtitle}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {item.communityRating ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Ionicons name='star' size={14} color='gold' />
            <Text
              style={{
                fontSize: layout.metaSize,
                color: "rgba(255,255,255,0.9)",
              }}
            >
              {item.communityRating.toFixed(1)}
            </Text>
          </View>
        ) : null}
        {item.badges.map((badge) => (
          <Text
            key={badge}
            style={{
              fontSize: layout.metaSize,
              color: "rgba(255,255,255,0.75)",
            }}
          >
            {badge}
          </Text>
        ))}
      </View>
      {item.overview ? (
        <Text
          numberOfLines={layout.overviewLines}
          style={{
            fontSize: layout.overviewSize,
            lineHeight: Math.round(layout.overviewSize * 1.4),
            color: "rgba(255,255,255,0.8)",
          }}
        >
          {item.overview}
        </Text>
      ) : null}
      {item.progress && item.progress > 0.01 ? (
        <View
          style={{
            height: 4,
            width: compact ? "100%" : "60%",
            borderRadius: 2,
            backgroundColor: "rgba(255,255,255,0.25)",
            overflow: "hidden",
            marginTop: 4,
          }}
        >
          <View
            style={{
              height: "100%",
              width: `${Math.min(item.progress, 1) * 100}%`,
              backgroundColor: "#FFFFFF",
            }}
          />
        </View>
      ) : null}
      {action}
    </View>
  </Pressable>
);

/**
 * The home hero, as the TV draws it: each title's backdrop across the whole
 * width, its logo, details and overview over a dark gradient, and the filter
 * menu in the corner. In a large window (iPad, Mac) the text sits on the
 * left; on a phone the slide stands taller than wide and the text runs
 * across its lower half.
 */
/** A slide's dot; the current one is a bar that fills until the next slide. */
const HeroDot: React.FC<{
  title: string;
  active: boolean;
  /** Whether the bar fills: the slides move on by themselves. */
  running: boolean;
  onPress: () => void;
}> = ({ title, active, running, onPress }) => {
  const fill = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fill.setValue(0);
    if (!active || !running) return;
    const animation = Animated.timing(fill, {
      toValue: 1,
      duration: HERO_AUTO_ADVANCE_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [active, running, fill]);

  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={title}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      onPress={onPress}
      style={{
        width: active ? 28 : 6,
        height: 6,
        borderRadius: 3,
        overflow: "hidden",
        backgroundColor: "rgba(255,255,255,0.35)",
      }}
    >
      {active ? (
        <Animated.View
          testID='hero-dot-fill'
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: Colors.primary,
            transformOrigin: "left",
            // Still, the bar is full: the current slide reads at a glance.
            transform: [{ scaleX: running ? fill : 1 }],
          }}
        />
      ) : null}
    </Pressable>
  );
};

export const HomeHeroWide: React.FC<{
  items: HeroCarouselItem[];
  filterSections: HeroCarouselFilterSection[];
  filterLabel: string;
  onItemPress: (id: string) => void;
  onFilterToggle: (key: string) => void;
  /**
   * How far the hero reaches up under the page's transparent header, to the
   * screen's top edge: the picture has no cut above it. 0 where the header
   * is opaque.
   */
  bleedTop?: number;
  /** The slide's height below the bleed; the home's own when left out. */
  slideHeight?: number;
  /** Drawn under a slide's text: a button of the page's own. */
  renderAction?: (id: string) => React.ReactNode;
}> = ({
  items,
  filterSections,
  filterLabel,
  onItemPress,
  onFilterToggle,
  bleedTop = 0,
  slideHeight,
  renderAction,
}) => {
  // Beside the iPad's sidebar the hero has the pane's width, but its layout
  // and height stay the window's: a narrower slide would be the phone's
  // hero, or too low for the header over it.
  const width = usePaneWidth();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const compact = windowWidth < HERO_COMPACT_MAX_WIDTH;
  const height =
    (slideHeight ?? heroWideHeight(windowWidth, windowHeight)) + bleedTop;
  const layout = compact ? LAYOUT.compact : LAYOUT.wide;
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<HeroCarouselItem>>(null);

  // A rotation or a resized Mac window changes the page width, and the list
  // keeps its old offset, which then falls between two slides.
  const indexRef = useRef(index);
  indexRef.current = index;
  useEffect(() => {
    listRef.current?.scrollToOffset({
      offset: indexRef.current * width,
      animated: false,
    });
  }, [width]);

  // The slides move on by themselves while the page is in front and the
  // user leaves them alone; a drag holds them, its end starts the bar again.
  const [dragging, setDragging] = useState(false);
  const [cycle, setCycle] = useState(0);
  const isFocused = useIsFocused();
  const running = items.length > 1 && isFocused && !dragging;

  const goTo = useCallback(
    (next: number) => {
      listRef.current?.scrollToOffset({ offset: next * width, animated: true });
      setIndex(next);
      setCycle((c) => c + 1);
    },
    [width],
  );

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(
      () => goTo((indexRef.current + 1) % items.length),
      HERO_AUTO_ADVANCE_MS,
    );
    return () => clearTimeout(timer);
    // cycle restarts the wait after a drag back to the same slide or a tap.
  }, [running, index, cycle, items.length, goTo]);

  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setDragging(false);
      setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
      setCycle((c) => c + 1);
    },
    [width],
  );

  const groups: OptionGroup[] = filterSections.map((section) => ({
    title: section.title ?? undefined,
    options: section.options.map((option) =>
      option.destructive
        ? {
            type: "action" as const,
            label: option.label,
            onPress: () => onFilterToggle(option.key),
          }
        : {
            type: "toggle" as const,
            label: option.label,
            value: option.enabled,
            onToggle: () => onFilterToggle(option.key),
          },
    ),
  }));

  return (
    <View style={{ width, height: height + 28, marginTop: 8 - bleedTop }}>
      {/* Drawn at the window's width, cut by the page: blurred again at a
          new width, it held the screen while the iPad's sidebar moved. */}
      <HeroAmbient
        uri={items[index]?.backdropUrl}
        width={Math.max(width, windowWidth)}
        slideHeight={height}
      />
      {items.length === 0 ? (
        <View style={{ width, height }} />
      ) : (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(item) => item.id}
          horizontal
          testID='hero-slides'
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => setDragging(true)}
          // A drag let go with no swing (or a vertical page scroll that
          // began on the hero) ends with no momentum event: release here,
          // or the slides would stay held for good.
          onScrollEndDrag={() => {
            setDragging(false);
            setCycle((c) => c + 1);
          }}
          onMomentumScrollEnd={onScrollEnd}
          getItemLayout={(_, i) => ({
            length: width,
            offset: width * i,
            index: i,
          })}
          renderItem={({ item }) => (
            <HeroSlide
              item={item}
              width={width}
              canvasWidth={Math.max(width, windowWidth)}
              height={height}
              layout={layout}
              compact={compact}
              bleedTop={bleedTop}
              onPress={onItemPress}
              action={renderAction?.(item.id)}
            />
          )}
        />
      )}
      {groups.length > 0 ? (
        <View
          style={{
            position: "absolute",
            top: bleedTop + 16,
            right: 20,
          }}
        >
          <PlatformDropdown
            title={filterLabel}
            groups={groups}
            trigger={
              <HeroSurface
                accessibilityLabel={filterLabel}
                interactive
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: hasLiquidGlass
                    ? undefined
                    : "rgba(0,0,0,0.45)",
                }}
              >
                <Ionicons name='filter' size={18} color='#FFFFFF' />
              </HeroSurface>
            }
          />
        </View>
      ) : null}
      {items.length > 1 ? (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: 6,
            marginTop: 12,
          }}
        >
          {items.map((item, i) => (
            <HeroDot
              // A new cycle starts the bar from empty.
              key={i === index ? `${item.id}-${cycle}` : item.id}
              title={item.title}
              active={i === index}
              running={running}
              onPress={() => goTo(i)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};
