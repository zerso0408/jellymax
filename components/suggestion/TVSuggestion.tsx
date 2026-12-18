import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { LinearGradient } from "expo-linear-gradient";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { StyleSheet, TVFocusGuideView, View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { TVButton } from "@/components/tv/TVButton";
import { TVTrailerButton } from "@/components/tv/TVTrailerButton";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { useSuggestionDeck } from "@/hooks/useSuggestionDeck";
import { apiAtom } from "@/providers/JellyfinProvider";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { suggestionFacts } from "@/utils/library/suggestionFacts";
import { scaleSize } from "@/utils/scaleSize";

const IMAGE_WIDTH = 1920;
const TEXT_WIDTH = scaleSize(1000);

/** A random title of a list over the whole screen, the next a press away. */
export const TVSuggestion: React.FC<{
  titles: BaseItemDto[];
  fetchMore: () => Promise<BaseItemDto[]>;
  onOpen: (item: BaseItemDto) => void;
}> = ({ titles, fetchMore, onOpen }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const { item, next, hasNext } = useSuggestionDeck(titles, fetchMore);
  if (!item) return null;

  const imageUrl = getItemImageUrl(api, item, "backdrop", {
    width: IMAGE_WIDTH,
  });

  return (
    <View style={styles.page}>
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit='cover'
          cachePolicy='memory-disk'
          transition={300}
        />
      ) : null}
      <LinearGradient
        colors={["rgba(0,0,0,0.85)", "rgba(0,0,0,0.5)", "rgba(0,0,0,0)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.8)"]}
        locations={[0.4, 1]}
        style={StyleSheet.absoluteFill}
      />
      <TVFocusGuideView
        autoFocus
        trapFocusUp
        trapFocusDown
        trapFocusLeft
        trapFocusRight
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingHorizontal: sizes.padding.horizontal,
          paddingBottom: scaleSize(90),
        }}
      >
        <Text
          numberOfLines={2}
          style={{
            width: TEXT_WIDTH,
            fontSize: typography.display,
            fontWeight: "bold",
            color: "#FFFFFF",
          }}
        >
          {item.Name}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            width: TEXT_WIDTH,
            fontSize: typography.body,
            color: "rgba(255,255,255,0.75)",
            marginTop: scaleSize(12),
          }}
        >
          {suggestionFacts(item).join("  ·  ")}
        </Text>
        <Text
          numberOfLines={4}
          style={{
            width: TEXT_WIDTH,
            fontSize: typography.body,
            color: "rgba(255,255,255,0.9)",
            marginTop: scaleSize(20),
          }}
        >
          {item.Overview}
        </Text>
        <View
          style={{
            flexDirection: "row",
            gap: scaleSize(20),
            marginTop: scaleSize(36),
          }}
        >
          {/* The trailer stands last: not every title has one, and the
              button the focus is on must not move from under it. */}
          <TVButton
            onPress={() => onOpen(item)}
            hasTVPreferredFocus
            variant='primary'
          >
            <Ionicons
              name='information-circle-outline'
              size={scaleSize(28)}
              color='#000000'
              style={{ marginRight: scaleSize(10) }}
            />
            <Text
              style={{
                fontSize: typography.callout,
                fontWeight: "bold",
                color: "#000000",
              }}
            >
              {t("library.suggest.open")}
            </Text>
          </TVButton>
          {hasNext ? (
            <TVButton onPress={next} variant='glass'>
              <Ionicons
                name='dice-outline'
                size={scaleSize(28)}
                color='#FFFFFF'
                style={{ marginRight: scaleSize(10) }}
              />
              <Text
                style={{
                  fontSize: typography.callout,
                  fontWeight: "bold",
                  color: "#FFFFFF",
                }}
              >
                {t("library.suggest.next")}
              </Text>
            </TVButton>
          ) : null}
          <TVTrailerButton item={item} />
        </View>
      </TVFocusGuideView>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#000000" },
});
