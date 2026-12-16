import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { TouchableItemRouter } from "@/components/common/TouchableItemRouter";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";

const POSTER_WIDTH = 92;
const POSTER_HEIGHT = 138;
const PORTRAIT_SIZE = 96;

/** The kinds a top hit can be, as the line under its name names them. */
const KIND_KEYS: Partial<Record<NonNullable<BaseItemDto["Type"]>, string>> = {
  Movie: "search.kind.movie",
  Series: "search.kind.series",
  Person: "search.kind.person",
  BoxSet: "search.kind.collection",
};

/**
 * The best match, large above the result rows as the Apple TV app shows it:
 * the poster, or a person's round photo, beside the name, its kind and year.
 * A tap opens it as its card in a row would.
 */
export const SearchTopHit: React.FC<{ item: BaseItemDto }> = ({ item }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const isPerson = item.Type === "Person";
  const imageUrl = useMemo(
    () =>
      getItemImageUrl(api, item, "primary", {
        width: isPerson ? PORTRAIT_SIZE : POSTER_WIDTH,
        height: isPerson ? PORTRAIT_SIZE : POSTER_HEIGHT,
      }),
    [api, item, isPerson],
  );
  const kindKey = item.Type ? KIND_KEYS[item.Type] : undefined;
  const detail = [kindKey ? t(kindKey) : null, item.ProductionYear]
    .filter(Boolean)
    .join(" · ");

  return (
    <View className='px-4 mb-6'>
      <Text className='text-lg font-bold mb-2'>{t("search.top_hit")}</Text>
      <TouchableItemRouter
        item={item}
        testID='search-top-hit'
        className='flex flex-row items-center bg-neutral-900 rounded-2xl p-3'
      >
        <View
          style={{
            width: isPerson ? PORTRAIT_SIZE : POSTER_WIDTH,
            height: isPerson ? PORTRAIT_SIZE : POSTER_HEIGHT,
            borderRadius: isPerson ? PORTRAIT_SIZE / 2 : 10,
            overflow: "hidden",
            backgroundColor: "#262626",
          }}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit='cover'
            />
          ) : null}
        </View>
        <View className='flex-1 ml-4'>
          <Text numberOfLines={2} className='text-xl font-bold'>
            {item.Name}
          </Text>
          {detail ? (
            <Text className='text-neutral-400 mt-1'>{detail}</Text>
          ) : null}
        </View>
      </TouchableItemRouter>
    </View>
  );
};
