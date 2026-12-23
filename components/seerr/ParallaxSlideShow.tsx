import { FlashList } from "@shopify/flash-list";
import type React from "react";
import {
  type PropsWithChildren,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Platform,
  useWindowDimensions,
  View,
  type ViewProps,
} from "react-native";
import { panePosterColumns } from "@/components/cards/posterGridColumns";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { WebTopShade } from "@/components/common/WebTopShade";
import { ParallaxScrollView } from "@/components/ParallaxPage";
import {
  SEERR_WEB_BACKDROP_DURATION_MS,
  SEERR_WEB_BACKDROP_FADE_MS,
  SEERR_WIDE_GRID_GAP,
} from "@/constants/Seerr";
import { useLargeWindow } from "@/hooks/useLargeWindow";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { GridSkeleton } from "./GridSkeleton";

const ANIMATION_ENTER = 250;
const ANIMATION_EXIT = 250;
const BACKDROP_DURATION = 5000;
const PHONE_COLUMNS = 3;
/** The page's side padding, px-4. */
const PAGE_INSET = 16;

type Render = React.ComponentType<any> | React.ReactElement | null | undefined;

interface Props<T> {
  data: T[];
  images: string[];
  logo?: React.ReactElement;
  HeaderContent?: () => React.ReactElement;
  MainContent?: () => React.ReactElement;
  listHeader: string;
  /** `width` is the poster's in a wide window; a phone's posters have their own. */
  renderItem: (item: T, index: number, width?: number) => Render;
  keyExtractor: (item: T) => string;
  onEndReached?: (() => void) | null | undefined;
  isLoading?: boolean;
  /** A bar across the page, over the titles. */
  toolbar?: React.ReactElement;
}

const Backdrops: React.FC<{ images: string[] }> = ({ images }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const enterAnimation = useCallback(
    () =>
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: ANIMATION_ENTER,
        useNativeDriver: true,
      }),
    [fadeAnim],
  );

  const exitAnimation = useCallback(
    () =>
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: ANIMATION_EXIT,
        useNativeDriver: true,
      }),
    [fadeAnim],
  );

  useEffect(() => {
    if (images?.length) {
      enterAnimation().start();

      const intervalId = setInterval(() => {
        Animated.sequence([enterAnimation(), exitAnimation()]).start(() => {
          fadeAnim.setValue(0);
          setCurrentIndex((prevIndex) => (prevIndex + 1) % images?.length);
        });
      }, BACKDROP_DURATION);

      return () => {
        clearInterval(intervalId);
      };
    }
  }, [
    fadeAnim,
    images,
    enterAnimation,
    exitAnimation,
    setCurrentIndex,
    currentIndex,
  ]);

  return (
    <Animated.Image
      key={images?.[currentIndex]}
      id={images?.[currentIndex]}
      source={{
        uri: images?.[currentIndex],
      }}
      style={{
        width: "100%",
        height: "100%",
        opacity: fadeAnim,
      }}
    />
  );
};

/**
 * The backdrops across a browser or desktop window, where a picture going dark
 * every few seconds was restless: each stays longer and melts into the next.
 */
const WebBackdrops: React.FC<{ images: string[] }> = ({ images }) => {
  const [index, setIndex] = useState(0);
  // A title without a picture has no turn.
  const shown = images.filter(Boolean);
  const count = shown.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = setInterval(
      () => setIndex((previous) => previous + 1),
      SEERR_WEB_BACKDROP_DURATION_MS,
    );
    return () => clearInterval(timer);
  }, [count]);

  return (
    <Image
      testID='web-backdrop'
      source={{ uri: shown[index % Math.max(1, count)] }}
      transition={SEERR_WEB_BACKDROP_FADE_MS}
      contentFit='cover'
      cachePolicy='memory-disk'
      style={{ width: "100%", height: "100%" }}
    />
  );
};

const ParallaxSlideShow = <T,>({
  data,
  images,
  logo,
  HeaderContent,
  MainContent,
  listHeader,
  renderItem,
  keyExtractor,
  onEndReached,
  isLoading = false,
  toolbar,
}: PropsWithChildren<Props<T> & ViewProps>) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isLarge, cardScale } = useLargeWindow();
  // Three phone posters across a browser or desktop window left most of it
  // empty: there the columns follow the width and the posters fill them.
  const isWide = Platform.OS === "web" && isLarge;
  const columns = isWide
    ? panePosterColumns(windowWidth, cardScale)
    : PHONE_COLUMNS;
  // Measured, as a browser's scrollbar takes some of the window.
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const gridWidth = measuredWidth || windowWidth - PAGE_INSET * 2;
  const posterWidth = isWide
    ? Math.floor((gridWidth + SEERR_WIDE_GRID_GAP) / columns) -
      SEERR_WIDE_GRID_GAP
    : undefined;

  const heading = listHeader ? (
    <Text className='text-lg font-bold my-2'>{listHeader}</Text>
  ) : null;

  return (
    <View
      className='flex-1 relative'
      style={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <ParallaxScrollView
        className='flex-1 opacity-100'
        headerHeight={300}
        onEndReached={onEndReached}
        headerImage={
          <View style={{ flex: 1 }}>
            {Platform.OS === "web" ? (
              <WebBackdrops images={images} />
            ) : (
              <Backdrops images={images} />
            )}
            {isWide && <WebTopShade />}
          </View>
        }
        logo={logo}
      >
        <View className='flex flex-col space-y-4 px-4'>
          <View className='flex flex-row justify-between w-full'>
            <View className='flex flex-col w-full'>{HeaderContent?.()}</View>
          </View>
          {MainContent?.()}
          {toolbar ? <View className='-mx-4'>{toolbar}</View> : null}
          <View
            onLayout={
              isWide
                ? (event) => setMeasuredWidth(event.nativeEvent.layout.width)
                : undefined
            }
          >
            {isLoading ? (
              <View>
                {heading}
                <View className={isWide ? undefined : "px-4"}>
                  <View
                    className='flex flex-row flex-wrap'
                    style={isWide && { columnGap: SEERR_WIDE_GRID_GAP - 8 }}
                  >
                    {Array.from({ length: columns * 3 }, (_, i) => (
                      <GridSkeleton key={i} index={i} width={posterWidth} />
                    ))}
                  </View>
                </View>
              </View>
            ) : (
              <FlashList
                // The last column's gap falls outside the page's edge.
                style={isWide && { marginRight: -SEERR_WIDE_GRID_GAP }}
                extraData={posterWidth}
                data={data}
                ListEmptyComponent={
                  <View className='flex flex-col items-center justify-center h-full'>
                    <Text className='font-bold text-xl text-neutral-500'>
                      No results
                    </Text>
                  </View>
                }
                contentInsetAdjustmentBehavior='automatic'
                ListHeaderComponent={heading}
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                //@ts-expect-error
                renderItem={({ item, index }) =>
                  renderItem(item, index, posterWidth)
                }
                keyExtractor={keyExtractor}
                numColumns={columns}
                ItemSeparatorComponent={() => (
                  <View
                    style={{
                      width: 8,
                      height: isWide ? SEERR_WIDE_GRID_GAP : 8,
                    }}
                  />
                )}
              />
            )}
          </View>
        </View>
      </ParallaxScrollView>
    </View>
  );
};

export default ParallaxSlideShow;
