import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { Colors } from "@/constants/Colors";
import type { Profile } from "@/utils/profiles";
import {
  getStartProfileChoice,
  type StartProfileChoice,
  setStartProfileChoice,
} from "@/utils/startProfile";

const sameChoice = (a: StartProfileChoice, b: StartProfileChoice) =>
  a.mode === b.mode &&
  (a.mode !== "profile" || (b.mode === "profile" && a.userId === b.userId));

/**
 * What the app opens with on this server: the picker, the profile used last,
 * or always the same profile. Only saved profiles can be the one: an unsaved
 * one could not be opened again.
 */
export const StartProfileSettings = ({
  serverUrl,
  profiles,
}: {
  serverUrl: string;
  profiles: readonly Profile[];
}) => {
  const { t } = useTranslation();
  const [choice, setChoice] = useState(() => getStartProfileChoice(serverUrl));

  const choose = (next: StartProfileChoice) => {
    setStartProfileChoice(serverUrl, next);
    setChoice(next);
  };

  const options: { choice: StartProfileChoice; title: string }[] = [
    { choice: { mode: "ask" }, title: t("profiles.start_ask") },
    { choice: { mode: "last" }, title: t("profiles.start_last") },
    ...profiles
      .filter((profile) => profile.saved)
      .map((profile) => ({
        choice: { mode: "profile", userId: profile.userId } as const,
        title: t("profiles.start_always", { name: profile.name }),
      })),
  ];

  return (
    <ListGroup
      title={t("profiles.start_title")}
      description={
        <Text className='text-xs text-neutral-500'>
          {t("profiles.start_description")}
        </Text>
      }
    >
      {options.map((option) => {
        const selected = sameChoice(option.choice, choice);
        return (
          <ListItem
            key={option.title}
            title={option.title}
            onPress={() => choose(option.choice)}
          >
            {selected && (
              <View
                accessible
                accessibilityLabel={t("profiles.start_selected")}
              >
                <Ionicons name='checkmark' size={20} color={Colors.primary} />
              </View>
            )}
          </ListItem>
        );
      })}
    </ListGroup>
  );
};
