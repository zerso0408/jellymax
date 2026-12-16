import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, RefreshControl, ScrollView, View } from "react-native";
import { Button } from "@/components/Button";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import SeerrPoster from "@/components/posters/SeerrPoster";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSeerr } from "@/hooks/useSeerr";
import { useSeerrWatchlistShelves } from "@/hooks/useSeerrWatchlist";
import { useSeerrWatchlistMenu } from "@/hooks/useSeerrWatchlistMenu";
import { watchlistKey, watchlistPosterResult } from "@/utils/seerr/watchlist";

/** A whole-page message: an icon, a title, a line, and maybe a button. */
const PageMessage: React.FC<{
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  action?: { label: string; onPress: () => void; loading?: boolean };
}> = ({ icon, title, description, action }) => (
  <View className='flex-1 items-center justify-center px-8'>
    <Ionicons name={icon} size={64} color='#4b5563' />
    <Text className='text-xl font-semibold mt-4 text-center'>{title}</Text>
    <Text className='text-neutral-400 text-center mt-2 mb-6'>
      {description}
    </Text>
    {action && (
      <Button
        onPress={action.onPress}
        loading={action.loading}
        className='px-6'
      >
        <Text className='font-semibold'>{action.label}</Text>
      </Button>
    )}
  </View>
);

/**
 * The phone's watchlist: the user's Seerr watchlist on three shelves, what
 * can be played, what was asked for and what is missing. Each poster opens
 * the Seerr page, which plays what the library has and requests the rest.
 */
export const SeerrWatchlistPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { seerrApi } = useSeerr();
  const openMenu = useSeerrWatchlistMenu();
  const {
    shelves,
    visibleCount,
    data,
    isLoading,
    isFetching,
    errorUpdateCount,
    refetch,
  } = useSeerrWatchlistShelves();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  if (!seerrApi) {
    return (
      <PageMessage
        icon='settings-outline'
        title={t("watchlists.seerr_not_configured_title")}
        description={t("watchlists.seerr_not_configured_description")}
        action={{
          label: t("watchlists.go_to_settings"),
          onPress: () => router.push("/settings/plugins/seerr/page"),
        }}
      />
    );
  }

  // A read that failed with no list stays failed while it is asked again,
  // so the Retry is not swapped for the loader under the user's finger.
  if (!data && errorUpdateCount > 0) {
    return (
      <PageMessage
        icon='cloud-offline-outline'
        title={t("watchlists.load_failed_title")}
        description={t("watchlists.seerr_load_failed_description")}
        action={{
          label: t("home.retry"),
          onPress: () => void refetch(),
          loading: isFetching,
        }}
      />
    );
  }

  if (isLoading && !data) {
    return (
      <View
        testID='watchlist-loading'
        className='flex-1 items-center justify-center'
      >
        <Loader />
      </View>
    );
  }

  if (!visibleCount) {
    return (
      <PageMessage
        icon='bookmark-outline'
        title={t("watchlists.seerr_empty_title")}
        description={t("watchlists.seerr_empty_description")}
      />
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingTop: Platform.OS === "android" ? 10 : 0,
        paddingBottom: 100,
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
      }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      {shelves.map(({ shelf, titles }) => (
        <View key={shelf} className='mb-6'>
          <Text className='text-lg font-bold pb-3'>
            {t(`watchlists.shelf_${shelf}`)}
          </Text>
          <View className='flex-row flex-wrap' style={{ rowGap: 16 }}>
            {titles.map((title) => (
              <SeerrPoster
                key={watchlistKey(title.entry)}
                item={watchlistPosterResult(title.entry, title.details)}
                onLongPress={() => openMenu(title)}
              />
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
};
