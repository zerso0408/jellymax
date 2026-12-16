import { useAtomValue } from "jotai";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { apiAtom } from "@/providers/JellyfinProvider";
import { getVersionInfo } from "@/utils/version";

/** The characters of the token shown while it is hidden, enough to tell two apart. */
const TOKEN_VISIBLE_TAIL = 4;

/** The token hidden but for its end, so a screenshot or a look over the shoulder gives nothing away. */
export const maskToken = (token: string): string =>
  token.length <= TOKEN_VISIBLE_TAIL
    ? "••••"
    : `••••••••${token.slice(-TOKEN_VISIBLE_TAIL)}`;

/**
 * The technical details, at the end of the settings: the server, the build, and the access
 * token, which shows in full only while tapped open.
 */
export const SettingsInfoGroup: React.FC = () => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const [showToken, setShowToken] = useState(false);
  const { display: version } = getVersionInfo();
  const token = api?.accessToken;

  return (
    <View className='mb-4'>
      <ListGroup title={t("home.settings.info.title")}>
        <ListItem
          title={t("home.settings.user_info.server")}
          value={api?.basePath}
        />
        <ListItem
          title={t("home.settings.user_info.app_version")}
          value={version}
        />
        {token ? (
          <ListItem
            testID='settings-token'
            title={t("home.settings.user_info.token")}
            subtitle={
              showToken
                ? t("home.settings.info.hide_token")
                : t("home.settings.info.show_token")
            }
            value={showToken ? token : maskToken(token)}
            onPress={() => setShowToken((shown) => !shown)}
          />
        ) : null}
      </ListGroup>
    </View>
  );
};
