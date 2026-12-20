import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, View } from "react-native";
import { HorizontalScroll } from "@/components/common/HorizontalScroll";
import { LibrarySearchField } from "@/components/common/LibrarySearchField";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { CreatePlaylistModal } from "@/components/music/CreatePlaylistModal";
import { MusicAlbumCard } from "@/components/music/MusicAlbumCard";
import { MusicArtistCard } from "@/components/music/MusicArtistCard";
import { useMusicLibraryId } from "@/components/music/MusicLibraryContext";
import { MusicTrackItem } from "@/components/music/MusicTrackItem";
import { PlaylistPickerSheet } from "@/components/music/PlaylistPickerSheet";
import { TrackOptionsSheet } from "@/components/music/TrackOptionsSheet";
import { Colors } from "@/constants/Colors";
import { MUSIC_SEARCH_ARTISTS_SHOWN } from "@/constants/Music";
import { useMusicSearch } from "@/hooks/useMusicSearch";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { writeDebugLog } from "@/utils/log";

export default function SuggestionsScreen() {
  const libraryId = useMusicLibraryId();
  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [selectedTrack, setSelectedTrack] = useState<BaseItemDto | null>(null);
  const [trackOptionsOpen, setTrackOptionsOpen] = useState(false);
  const [playlistPickerOpen, setPlaylistPickerOpen] = useState(false);
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);
  const [search, setSearch] = useState("");
  const found = useMusicSearch(libraryId, search);

  const handleTrackOptionsPress = useCallback((track: BaseItemDto) => {
    setSelectedTrack(track);
    setTrackOptionsOpen(true);
  }, []);

  const handleAddToPlaylist = useCallback(() => {
    setPlaylistPickerOpen(true);
  }, []);

  const handleCreateNewPlaylist = useCallback(() => {
    setCreatePlaylistOpen(true);
  }, []);

  const isReady = Boolean(api && user?.Id && libraryId);

  writeDebugLog("Music suggestions params", {
    libraryId,
    isReady,
  });

  // Latest audio is grouped into the most recently added albums by Jellyfin.
  const {
    data: latestAlbums,
    isLoading: loadingLatest,
    isError: isLatestError,
    error: latestError,
    refetch: refetchLatest,
  } = useQuery({
    queryKey: ["music-latest", libraryId, user?.Id],
    queryFn: async () => {
      const libraryApi = getLibraryApi(api!);
      const response = await libraryApi.getLatestMedia({
        userId: user!.Id!,
        parentId: libraryId,
        includeItemTypes: ["Audio"],
        limit: 20,
        fields: ["PrimaryImageAspectRatio"],
        imageTypeLimit: 1,
        enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
      });

      if (Array.isArray(response.data) && response.data.length > 0) {
        return response.data;
      }

      // Some servers do not group latest audio into albums.
      const fallback = await libraryApi.getItems({
        userId: user!.Id!,
        parentId: libraryId,
        includeItemTypes: ["MusicAlbum"],
        sortBy: ["DateCreated"],
        sortOrder: ["Descending"],
        limit: 20,
        recursive: true,
        fields: ["PrimaryImageAspectRatio", "SortName"],
        imageTypeLimit: 1,
        enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
        enableTotalRecordCount: false,
      });
      return fallback.data.Items || [];
    },
    enabled: isReady,
  });

  // Recently played - matches web: SortBy=DatePlayed, Filters=IsPlayed
  const {
    data: recentlyPlayed,
    isLoading: loadingRecentlyPlayed,
    isError: isRecentlyPlayedError,
    error: recentlyPlayedError,
    refetch: refetchRecentlyPlayed,
  } = useQuery({
    queryKey: ["music-recently-played", libraryId, user?.Id],
    queryFn: async () => {
      const response = await getLibraryApi(api!).getItems({
        userId: user?.Id,
        parentId: libraryId,
        includeItemTypes: ["Audio"],
        sortBy: ["DatePlayed"],
        sortOrder: ["Descending"],
        limit: 10,
        recursive: true,
        fields: ["PrimaryImageAspectRatio", "SortName"],
        filters: ["IsPlayed"],
        imageTypeLimit: 1,
        enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
        enableTotalRecordCount: false,
      });
      return response.data.Items || [];
    },
    enabled: isReady,
  });

  // Frequently played - matches web: SortBy=PlayCount, Filters=IsPlayed
  const {
    data: frequentlyPlayed,
    isLoading: loadingFrequent,
    isError: isFrequentError,
    error: frequentError,
    refetch: refetchFrequent,
  } = useQuery({
    queryKey: ["music-frequently-played", libraryId, user?.Id],
    queryFn: async () => {
      const response = await getLibraryApi(api!).getItems({
        userId: user?.Id,
        parentId: libraryId,
        includeItemTypes: ["Audio"],
        sortBy: ["PlayCount"],
        sortOrder: ["Descending"],
        limit: 10,
        recursive: true,
        fields: ["PrimaryImageAspectRatio", "SortName"],
        filters: ["IsPlayed"],
        imageTypeLimit: 1,
        enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
        enableTotalRecordCount: false,
      });
      return response.data.Items || [];
    },
    enabled: isReady,
  });

  const isLoading = loadingLatest || loadingRecentlyPlayed || loadingFrequent;

  const handleRefresh = useCallback(() => {
    refetchLatest();
    refetchRecentlyPlayed();
    refetchFrequent();
  }, [refetchLatest, refetchRecentlyPlayed, refetchFrequent]);

  const sections = useMemo(() => {
    const result: {
      title: string;
      data: BaseItemDto[];
      type: "albums" | "tracks";
    }[] = [];

    // Latest albums section
    if (latestAlbums && latestAlbums.length > 0) {
      result.push({
        title: t("music.recently_added"),
        data: latestAlbums,
        type: "albums",
      });
    }

    // Recently played tracks
    if (recentlyPlayed && recentlyPlayed.length > 0) {
      result.push({
        title: t("music.recently_played"),
        data: recentlyPlayed,
        type: "tracks",
      });
    }

    // Frequently played tracks
    if (frequentlyPlayed && frequentlyPlayed.length > 0) {
      result.push({
        title: t("music.frequently_played"),
        data: frequentlyPlayed,
        type: "tracks",
      });
    }

    return result;
  }, [latestAlbums, frequentlyPlayed, recentlyPlayed, t]);

  if (!api || !user?.Id) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  if (!libraryId) {
    return (
      <View className='flex-1 justify-center items-center bg-black px-6'>
        <Text className='text-neutral-500 text-center'>
          {t("music.missing_library_id")}
        </Text>
      </View>
    );
  }

  const renderTracks = (tracks: BaseItemDto[]) =>
    tracks.map((track, index) => (
      <MusicTrackItem
        key={track.Id}
        track={track}
        index={index + 1}
        queue={tracks}
        onOptionsPress={handleTrackOptionsPress}
      />
    ));

  const errorMessage =
    (latestError as Error | undefined)?.message ||
    (recentlyPlayedError as Error | undefined)?.message ||
    (frequentError as Error | undefined)?.message ||
    "Unknown error";

  let content: React.ReactNode;
  if (found.active) {
    const results = found.data;
    const nothing =
      !!results &&
      results.artists.length + results.albums.length + results.tracks.length ===
        0;
    content =
      !results || (nothing && found.pending) ? (
        <View className='flex-1 justify-center items-center'>
          <Loader />
        </View>
      ) : nothing ? (
        <Text className='text-neutral-500 text-center mt-10'>
          {t("common.no_results")}
        </Text>
      ) : (
        <ScrollView
          keyboardDismissMode='on-drag'
          keyboardShouldPersistTaps='handled'
          contentContainerStyle={{
            paddingTop: 6,
            paddingBottom: insets.bottom + 100,
          }}
        >
          {results.artists.length > 0 && (
            <View className='mb-6 px-4'>
              <Text className='text-lg font-bold mb-1'>
                {t("music.tabs.artists")}
              </Text>
              {results.artists
                .slice(0, MUSIC_SEARCH_ARTISTS_SHOWN)
                .map((artist) => (
                  <MusicArtistCard key={artist.Id} artist={artist} />
                ))}
            </View>
          )}
          {results.albums.length > 0 && (
            <View className='mb-6'>
              <Text className='text-lg font-bold px-4 mb-3'>
                {t("music.tabs.albums")}
              </Text>
              <HorizontalScroll
                data={results.albums}
                height={178}
                keyExtractor={(item) => item.Id!}
                renderItem={(item) => <MusicAlbumCard album={item} />}
              />
            </View>
          )}
          {results.tracks.length > 0 && (
            <View className='mb-6'>
              <Text className='text-lg font-bold px-4 mb-1'>
                {t("music.tabs.tracks")}
              </Text>
              {renderTracks(results.tracks)}
            </View>
          )}
        </ScrollView>
      );
  } else if (isLoading && sections.length === 0) {
    // Only show loading if we have no cached data to display
    content = (
      <View className='flex-1 justify-center items-center'>
        <Loader />
      </View>
    );
  } else if (
    (isLatestError || isRecentlyPlayedError || isFrequentError) &&
    sections.length === 0
  ) {
    // Only show error if we have no cached data to display
    // This allows offline access to previously cached suggestions
    content = (
      <View className='flex-1 justify-center items-center px-6'>
        <Text className='text-neutral-500 text-center'>
          Failed to load music: {errorMessage}
        </Text>
      </View>
    );
  } else if (sections.length === 0) {
    content = (
      <View className='flex-1 justify-center items-center'>
        <Text className='text-neutral-500'>{t("music.no_suggestions")}</Text>
      </View>
    );
  } else {
    content = (
      <FlashList
        data={sections}
        keyboardDismissMode='on-drag'
        contentContainerStyle={{
          paddingBottom: insets.bottom + 100,
          paddingTop: 6,
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
        renderItem={({ item: section }) => (
          <View className='mb-6'>
            <Text className='text-lg font-bold px-4 mb-3'>{section.title}</Text>
            {section.type === "albums" ? (
              <HorizontalScroll
                data={section.data}
                height={178}
                keyExtractor={(item) => item.Id!}
                renderItem={(item) => <MusicAlbumCard album={item} />}
              />
            ) : (
              renderTracks(section.data.slice(0, 5))
            )}
          </View>
        )}
        keyExtractor={(item) => item.title}
      />
    );
  }

  return (
    <View className='flex-1 bg-black'>
      <View className='flex-row px-4 py-2.5'>
        <LibrarySearchField
          value={search}
          onChangeText={setSearch}
          placeholder={t("music.search_placeholder")}
        />
      </View>
      {content}
      <TrackOptionsSheet
        open={trackOptionsOpen}
        setOpen={setTrackOptionsOpen}
        track={selectedTrack}
        onAddToPlaylist={handleAddToPlaylist}
      />
      <PlaylistPickerSheet
        open={playlistPickerOpen}
        setOpen={setPlaylistPickerOpen}
        trackToAdd={selectedTrack}
        onCreateNew={handleCreateNewPlaylist}
      />
      <CreatePlaylistModal
        open={createPlaylistOpen}
        setOpen={setCreatePlaylistOpen}
        initialTrackId={selectedTrack?.Id}
      />
    </View>
  );
}
