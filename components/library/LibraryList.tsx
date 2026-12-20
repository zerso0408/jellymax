import { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  CollectionType,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi, getUserViewApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import {
  isBookLibrary,
  itemRouter,
} from "@/components/common/TouchableItemRouter";
import { Loader } from "@/components/Loader";
import { Colors } from "@/constants/Colors";
import { TAB_HEIGHT } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import {
  useOpenBookLibrary,
  usePrefetchBookLibraryKinds,
} from "@/hooks/useBooks";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useSettings } from "@/utils/atoms/settings";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const ICONS: Partial<Record<CollectionType, IconName>> = {
  movies: "film-outline",
  tvshows: "tv-outline",
  music: "musical-notes-outline",
  books: "book-outline",
  homevideos: "videocam-outline",
  boxsets: "albums-outline",
  playlists: "list-outline",
  livetv: "radio-outline",
  musicvideos: "musical-notes-outline",
  photos: "images-outline",
};

/** The row's icon box, and how far the separator is inset past it. */
const ICON_SIZE = 26;
const ROW_PADDING = 16;
const ICON_GAP = 14;

/**
 * The phone's Libraries tab: every library one under the other, an icon, its
 * name and a chevron, as in Apple Music. A row opens the library's own page;
 * music, books and Live TV open their own screens.
 */
export const LibraryList: React.FC = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  // Shared with TV and Home: one answer for every screen.
  const { data: userViews, isLoading } = useQuery({
    queryKey: ["user-views", user?.Id],
    queryFn: async () =>
      (await getUserViewApi(api!).getUserViews({ userId: user?.Id })).data
        .Items ?? [],
    staleTime: 60 * 1000,
    enabled: !!api && !!user?.Id,
  });

  const libraries = useMemo(
    () =>
      (userViews ?? []).filter(
        (library) => !settings?.hiddenLibraries?.includes(library.Id!),
      ),
    [userViews, settings?.hiddenLibraries],
  );

  // Counted among the views the server still has: an id left over from a
  // removed library hides nothing.
  const hiddenCount = (userViews ?? []).length - libraries.length;

  // A books library opens on its audiobooks or its e-books, known before the tap.
  const bookLibraryIds = useMemo(
    () => libraries.filter(isBookLibrary).map((library) => library.Id!),
    [libraries],
  );
  usePrefetchBookLibraryKinds(bookLibraryIds);
  const openBookLibrary = useOpenBookLibrary();

  // The library's page asks for the library first; asked here, it opens at once.
  useEffect(() => {
    if (!api || !user?.Id) return;
    for (const library of libraries) {
      queryClient.prefetchQuery({
        queryKey: ["library", library.Id],
        queryFn: async () =>
          (
            await getLibraryApi(api).getItem({
              itemId: library.Id!,
              userId: user.Id,
            })
          ).data,
        staleTime: 60 * 1000,
      });
    }
  }, [libraries, api, user?.Id, queryClient]);

  const open = useCallback(
    (library: BaseItemDto) => {
      if (isBookLibrary(library)) {
        openBookLibrary(library.Id!);
        return;
      }
      router.push(itemRouter(library, "(libraries)") as never);
    },
    [router, openBookLibrary],
  );

  if (isLoading && libraries.length === 0) {
    return (
      <View className='flex-1 items-center justify-center'>
        <Loader />
      </View>
    );
  }

  if (libraries.length === 0) {
    return (
      <View className='flex-1 items-center justify-center'>
        <Text className='text-lg text-neutral-500'>
          {t("library.no_libraries_found")}
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={libraries}
      keyExtractor={(library) => library.Id!}
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingTop: 8,
        paddingBottom: TAB_HEIGHT + insets.bottom + 24,
      }}
      ItemSeparatorComponent={() => (
        <View
          className='bg-neutral-800'
          style={{
            height: StyleSheet.hairlineWidth,
            marginLeft: insets.left + ROW_PADDING + ICON_SIZE + ICON_GAP,
          }}
        />
      )}
      ListFooterComponent={
        hiddenCount > 0 ? (
          <TouchableOpacity
            accessibilityRole='button'
            onPress={() =>
              router.push("/settings/appearance/hide-libraries/page" as never)
            }
            className='items-center px-8 pt-6'
          >
            <Text className='text-xs text-neutral-500 text-center'>
              {t("library.hidden_hint", { count: hiddenCount })}
            </Text>
          </TouchableOpacity>
        ) : undefined
      }
      renderItem={({ item: library }) => (
        <TouchableOpacity
          accessibilityRole='button'
          accessibilityLabel={library.Name ?? undefined}
          onPress={() => open(library)}
          className='flex-row items-center'
          style={{
            paddingVertical: 14,
            paddingLeft: insets.left + ROW_PADDING,
            paddingRight: insets.right + ROW_PADDING,
            gap: ICON_GAP,
          }}
        >
          <View style={{ width: ICON_SIZE, alignItems: "center" }}>
            <Ionicons
              name={
                (library.CollectionType &&
                  ICONS[library.CollectionType as CollectionType]) ||
                "folder-outline"
              }
              size={ICON_SIZE - 2}
              color={Colors.primaryLight}
            />
          </View>
          <Text numberOfLines={1} className='flex-1 text-lg'>
            {library.Name}
          </Text>
          <Ionicons name='chevron-forward' size={18} color='#525252' />
        </TouchableOpacity>
      )}
    />
  );
};
