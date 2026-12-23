import { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  SessionInfoDto,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  type StyleProp,
  TextInput,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import { toast } from "sonner-native";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";
import { Input } from "@/components/common/Input";
import { ItemImage } from "@/components/common/ItemImage";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ServerListState } from "@/components/server-admin/ServerListState";
import {
  REMOTE_SEARCH_DEBOUNCE_MS,
  REMOTE_TITLES_LIMIT,
} from "@/constants/RemoteControl";
import { useRemoteCommands } from "@/hooks/useRemoteSessions";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { remoteTitleLines } from "@/utils/jellyfin/remoteSessions";

/** The search pill's height and placeholder grey on Liquid Glass. */
const SEARCH_FIELD_HEIGHT = 40;
const GLASS_GREY = "rgba(255,255,255,0.6)";

/** The poster of a row, in points. */
const ROW_POSTER_WIDTH = 40;
const ROW_POSTER_HEIGHT = 60;

interface RowProps {
  item: BaseItemDto;
  sending: boolean;
  disabled: boolean;
  onPress: () => void;
  /** Set by the ListGroup around it: the line under the row. */
  style?: StyleProp<ViewStyle>;
}

const TitleRow: React.FC<RowProps> = ({
  item,
  sending,
  disabled,
  onPress,
  style,
}) => {
  const { title, subtitle } = remoteTitleLines(item);
  return (
    <TouchableOpacity
      accessibilityRole='button'
      disabled={disabled}
      onPress={onPress}
      style={style}
      className='flex flex-row items-center bg-neutral-900 px-4 py-2'
    >
      <View
        className='rounded overflow-hidden'
        style={{ width: ROW_POSTER_WIDTH, height: ROW_POSTER_HEIGHT }}
      >
        <ItemImage
          item={item}
          kind='poster'
          width={ROW_POSTER_WIDTH}
          height={ROW_POSTER_HEIGHT}
          contentFit='cover'
          style={{ width: "100%", height: "100%" }}
        />
      </View>
      <View className='mx-3 flex-1'>
        <Text numberOfLines={1}>{title}</Text>
        {!!subtitle && (
          <Text numberOfLines={1} className='text-[12px] mt-0.5 text-[#9899A1]'>
            {subtitle}
          </Text>
        )}
      </View>
      {sending ? (
        <ActivityIndicator size='small' color='white' />
      ) : (
        <Ionicons name='play' size={18} color='white' />
      )}
    </TouchableOpacity>
  );
};

/**
 * Titles to play on the device: what the user is watching, or what a search
 * finds. A tap starts one there, in place of what is playing.
 */
export const RemoteTitlePicker: React.FC<{ session: SessionInfoDto }> = ({
  session,
}) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const userId = useAtomValue(userAtom)?.Id;
  const { play } = useRemoteCommands();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(
      () => setSearch(text.trim()),
      REMOTE_SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [text]);

  const { data: items, isError } = useQuery({
    queryKey: ["remote-titles", api?.basePath, userId, search],
    queryFn: async ({ signal }) => {
      const library = getLibraryApi(api!);
      const { data } = search
        ? await library.getItems(
            {
              userId,
              searchTerm: search,
              includeItemTypes: ["Movie", "Series", "Episode"],
              recursive: true,
              limit: REMOTE_TITLES_LIMIT,
            },
            { signal },
          )
        : await library.getResumeItems(
            {
              userId,
              includeItemTypes: ["Movie", "Episode"],
              limit: REMOTE_TITLES_LIMIT,
            },
            { signal },
          );
      return data.Items ?? [];
    },
    enabled: !!api && !!userId,
  });

  const start = async (item: BaseItemDto) => {
    setSendingId(item.Id ?? null);
    const sent = await play(session, item);
    setSendingId(null);
    if (sent)
      toast.success(
        t("remote.playing_on", {
          title: remoteTitleLines(item).title,
          device: session.DeviceName,
        }),
      );
  };

  return (
    <View className='flex flex-col gap-y-4'>
      {hasLiquidGlass ? (
        // A glass pill with a magnifier, as the settings' search.
        <GlassSurface
          style={{
            flexDirection: "row",
            alignItems: "center",
            height: SEARCH_FIELD_HEIGHT,
            borderRadius: SEARCH_FIELD_HEIGHT / 2,
            paddingHorizontal: 14,
          }}
        >
          <Ionicons name='search' size={18} color={GLASS_GREY} />
          <TextInput
            placeholder={t("remote.search_placeholder")}
            placeholderTextColor={GLASS_GREY}
            accessibilityLabel={t("remote.search_placeholder")}
            value={text}
            onChangeText={setText}
            autoCorrect={false}
            clearButtonMode='while-editing'
            returnKeyType='search'
            className='flex-1 ml-2 text-white text-base'
          />
        </GlassSurface>
      ) : (
        <Input
          placeholder={t("remote.search_placeholder")}
          accessibilityLabel={t("remote.search_placeholder")}
          value={text}
          onChangeText={setText}
          autoCorrect={false}
          clearButtonMode='while-editing'
          returnKeyType='search'
        />
      )}
      {items?.length ? (
        <ListGroup title={search ? undefined : t("remote.continue_watching")}>
          {items.map((item) => (
            <TitleRow
              key={item.Id}
              item={item}
              sending={sendingId === item.Id}
              disabled={sendingId !== null}
              onPress={() => void start(item)}
            />
          ))}
        </ListGroup>
      ) : items && !search ? null : (
        <ServerListState
          message={
            items
              ? t("common.no_results")
              : isError
                ? t("remote.titles_unavailable")
                : undefined
          }
        />
      )}
    </View>
  );
};
