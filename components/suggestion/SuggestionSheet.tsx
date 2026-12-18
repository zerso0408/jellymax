import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Button } from "@/components/Button";
import { Image } from "@/components/common/ServerImage";
import { SheetView } from "@/components/common/SheetContent";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { SUGGESTION_SHEET_MAX_WIDTH } from "@/constants/Filters";
import { useItemTrailer } from "@/hooks/useItemTrailer";
import { useOpenTrailer } from "@/hooks/useOpenTrailer";
import { useSuggestionDeck } from "@/hooks/useSuggestionDeck";
import { apiAtom } from "@/providers/JellyfinProvider";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { suggestionFacts } from "@/utils/library/suggestionFacts";

const IMAGE_WIDTH = 1000;
// Every suggestion takes the same room, so the buttons stay under the finger.
const OVERVIEW_LINES = 4;
const OVERVIEW_LINE_HEIGHT = 20;

/** A random title of a list, with the next one a tap away. */
export const SuggestionSheet: React.FC<{
  titles: BaseItemDto[];
  fetchMore: () => Promise<BaseItemDto[]>;
  onOpen: (item: BaseItemDto) => void;
}> = ({ titles, fetchMore, onOpen }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const { item, next, hasNext, isLoading } = useSuggestionDeck(
    titles,
    fetchMore,
  );
  const trailer = useItemTrailer(item);
  const openTrailer = useOpenTrailer();
  if (!item) return null;

  const imageUrl =
    getItemImageUrl(api, item, "backdrop", { width: IMAGE_WIDTH }) ??
    getItemImageUrl(api, item, "primary", { width: IMAGE_WIDTH });

  return (
    <SheetView>
      {/* A view of its own: the sheet's lies absolute, and cannot be centered. */}
      <View
        style={{
          width: "100%",
          maxWidth: SUGGESTION_SHEET_MAX_WIDTH,
          alignSelf: "center",
        }}
      >
        <TouchableOpacity
          onPress={() => onOpen(item)}
          accessibilityRole='button'
          accessibilityLabel={item.Name ?? ""}
        >
          <View
            className='rounded-2xl overflow-hidden bg-neutral-800'
            style={{ aspectRatio: 16 / 9 }}
          >
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={{ width: "100%", height: "100%" }}
                contentFit='cover'
                cachePolicy='memory-disk'
                transition={200}
              />
            ) : null}
          </View>
        </TouchableOpacity>
        <Text numberOfLines={1} className='text-2xl font-bold mt-4'>
          {item.Name}
        </Text>
        <Text numberOfLines={1} className='text-sm text-neutral-400 mt-1'>
          {suggestionFacts(item).join("  ·  ")}
        </Text>
        <Text
          numberOfLines={OVERVIEW_LINES}
          className='text-sm text-neutral-300 mt-3'
          style={{
            lineHeight: OVERVIEW_LINE_HEIGHT,
            height: OVERVIEW_LINES * OVERVIEW_LINE_HEIGHT,
          }}
        >
          {item.Overview}
        </Text>
        <View className='flex flex-row mt-4' style={{ gap: 10 }}>
          <View className='flex-1'>
            <Button onPress={() => onOpen(item)}>
              {t("library.suggest.open")}
            </Button>
          </View>
          {trailer ? (
            <TouchableOpacity
              testID='suggestion-trailer'
              onPress={() => openTrailer(trailer)}
              accessibilityRole='button'
              accessibilityLabel={t("item_card.actions.trailer")}
              className='rounded-xl bg-neutral-800 items-center justify-center px-4'
            >
              <Ionicons name='film-outline' size={22} color='white' />
            </TouchableOpacity>
          ) : null}
        </View>
        {hasNext ? (
          <TouchableOpacity
            testID='suggestion-next'
            onPress={next}
            disabled={isLoading}
            accessibilityRole='button'
            className='flex flex-row items-center justify-center rounded-xl bg-neutral-800 mt-3'
            style={{ height: 48 }}
          >
            {isLoading ? (
              <Loader />
            ) : (
              <>
                <Ionicons
                  name='dice-outline'
                  size={20}
                  color='white'
                  style={{ marginRight: 8 }}
                />
                <Text className='font-semibold'>
                  {t("library.suggest.next")}
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    </SheetView>
  );
};
