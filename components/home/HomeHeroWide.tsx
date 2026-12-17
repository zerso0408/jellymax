import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import {
  type OptionGroup,
  PlatformDropdown,
} from "@/components/PlatformDropdown";
import { Colors } from "@/constants/Colors";
import type { HeroCarouselFilterSection, HeroCarouselItem } from "@/modules";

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
  height: number;
  layout: Layout;
  compact: boolean;
  onPress: (id: string) => void;
}> = ({ item, width, height, layout, compact, onPress }) => (
  <Pressable
    accessibilityRole='button'
    accessibilityLabel={item.title}
    onPress={() => onPress(item.id)}
    style={{ width, height }}
  >
    {item.backdropUrl ? (
      <Image
        source={{ uri: item.backdropUrl }}
        style={{ position: "absolute", inset: 0 }}
        contentFit='cover'
        cachePolicy='memory-disk'
      />
    ) : null}
    {compact ? (
      // The text runs across the slide's lower half: dark from there down,
      // into the page's black below the slide.
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.55)", "#000000"]}
        locations={[0.3, 0.62, 1]}
        style={{ position: "absolute", inset: 0 }}
      />
    ) : (
      <>
        {/* Dark to the left and the bottom, where the text sits, as on TV. */}
        <LinearGradient
          colors={["rgba(0,0,0,0.85)", "rgba(0,0,0,0.35)", "transparent"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 0.75, y: 0.5 }}
          style={{ position: "absolute", inset: 0 }}
        />
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.9)"]}
          start={{ x: 0.5, y: 0.45 }}
          end={{ x: 0.5, y: 1 }}
          style={{ position: "absolute", inset: 0 }}
        />
      </>
    )}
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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "flex-start",
            gap: 6,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.15)",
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
        </View>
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
export const HomeHeroWide: React.FC<{
  items: HeroCarouselItem[];
  filterSections: HeroCarouselFilterSection[];
  filterLabel: string;
  onItemPress: (id: string) => void;
  onFilterToggle: (key: string) => void;
}> = ({ items, filterSections, filterLabel, onItemPress, onFilterToggle }) => {
  const { width, height: windowHeight } = useWindowDimensions();
  const height = heroWideHeight(width, windowHeight);
  const compact = width < HERO_COMPACT_MAX_WIDTH;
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

  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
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
    <View style={{ width, height: height + 28, marginTop: 8 }}>
      {items.length === 0 ? (
        <View style={{ width, height, backgroundColor: "#111111" }} />
      ) : (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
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
              height={height}
              layout={layout}
              compact={compact}
              onPress={onItemPress}
            />
          )}
        />
      )}
      {groups.length > 0 ? (
        <View style={{ position: "absolute", top: 16, right: 20 }}>
          <PlatformDropdown
            title={filterLabel}
            groups={groups}
            trigger={
              <View
                accessibilityLabel={filterLabel}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "rgba(0,0,0,0.45)",
                }}
              >
                <Ionicons name='filter' size={18} color='#FFFFFF' />
              </View>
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
            <Pressable
              key={item.id}
              accessibilityRole='button'
              accessibilityLabel={item.title}
              hitSlop={6}
              onPress={() => {
                listRef.current?.scrollToIndex({ index: i, animated: true });
                setIndex(i);
              }}
              style={{
                width: i === index ? 18 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor:
                  i === index ? Colors.primary : "rgba(255,255,255,0.35)",
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};
