import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { isHeroCarouselAvailable } from "@/modules";
import { useSettings } from "@/utils/atoms/settings";

/**
 * The home screen's own settings on this device: the carousel at the top and the pictures of
 * the Continue Watching rows. The app's own rows (merged Continue Watching, Upcoming) only exist
 * on a server without Home Screen Sections, so their switches only show there.
 */
export const HomeDisplaySettings: React.FC<{ appRows: boolean }> = ({
  appRows,
}) => {
  const { t } = useTranslation();
  const { settings, updateSettings, pluginSettings } = useSettings();
  if (!settings) return null;

  return (
    <View className='mb-4' testID='home-display-settings'>
      <ListGroup title={t("home.settings.home_screen.display")}>
        {/* The switch tracks the native view rather than a platform: it is
            the only way back once the carousel's own menu turns it off, so it
            has to be offered wherever the carousel can render. */}
        {isHeroCarouselAvailable() && (
          <ListItem
            title={t("home.settings.appearance.show_hero_carousel")}
            subtitle={t("home.settings.appearance.show_hero_carousel_hint")}
            disabled={pluginSettings?.showHeroCarousel?.locked}
          >
            <SettingSwitch
              testID='home-hero-carousel'
              value={settings.showHeroCarousel}
              disabled={pluginSettings?.showHeroCarousel?.locked}
              onValueChange={(value) =>
                updateSettings({ showHeroCarousel: value })
              }
            />
          </ListItem>
        )}
        <ListItem
          title={t("home.settings.appearance.use_episode_images_next_up")}
          subtitle={t(
            "home.settings.appearance.use_episode_images_next_up_hint",
          )}
        >
          <SettingSwitch
            testID='home-episode-images'
            value={settings.useEpisodeImagesForNextUp}
            onValueChange={(value) =>
              updateSettings({ useEpisodeImagesForNextUp: value })
            }
          />
        </ListItem>
        {appRows && (
          <ListItem
            title={t(
              "home.settings.appearance.merge_next_up_continue_watching",
            )}
            subtitle={t(
              "home.settings.appearance.merge_next_up_continue_watching_hint",
            )}
          >
            <SettingSwitch
              testID='home-merge-next-up'
              value={settings.mergeNextUpAndContinueWatching}
              onValueChange={(value) =>
                updateSettings({ mergeNextUpAndContinueWatching: value })
              }
            />
          </ListItem>
        )}
        {appRows && (
          <ListItem
            title={t("home.settings.appearance.show_upcoming_on_home")}
            subtitle={t("home.settings.appearance.show_upcoming_on_home_hint")}
          >
            <SettingSwitch
              testID='home-upcoming'
              value={settings.showUpcomingOnHome}
              onValueChange={(value) =>
                updateSettings({ showUpcomingOnHome: value })
              }
            />
          </ListItem>
        )}
      </ListGroup>
    </View>
  );
};
