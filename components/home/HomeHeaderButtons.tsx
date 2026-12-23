import { useTranslation } from "react-i18next";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { SidebarShowHeaderButton } from "@/components/navigation/SidebarToggle";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { downloadsSupported } from "@/utils/downloadsSupported";

/**
 * Home's leading corner: the sidebar's ☰ where it is put away, the search and
 * the downloads. The search is a tab of its own as well, but beside the
 * sidebar, put away, nothing else on Home leads there.
 */
export const HomeHeaderLeft: React.FC<{
  hasDownloads: boolean;
  sidebarHidden: boolean;
}> = ({ hasDownloads, sidebarHidden }) => {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <HeaderButtonGroup>
      {sidebarHidden && <SidebarShowHeaderButton />}
      <HeaderButton
        testID='home-search-button'
        accessibilityRole='button'
        accessibilityLabel={t("tabs.search")}
        onPress={() => router.navigate("/(auth)/(tabs)/(search)")}
      >
        <HeaderIcon name='search' />
      </HeaderButton>
      {downloadsSupported && (
        <HeaderButton
          testID='home-downloads-button'
          accessibilityRole='button'
          accessibilityLabel={t("home.downloads.downloads_title")}
          // On Android the gap before the title follows the last button.
          placement='left'
          onPress={() => router.push("/(auth)/downloads")}
        >
          <HeaderIcon
            name='downloads'
            tintColor={hasDownloads ? Colors.primary : "white"}
          />
        </HeaderButton>
      )}
    </HeaderButtonGroup>
  );
};
