import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Colors } from "@/constants/Colors";
import { useMarkAsPlayed } from "@/hooks/useMarkAsPlayed";
import { scaleSize } from "@/utils/scaleSize";
import { TVButton } from "./TVButton";

export interface TVPlayedButtonProps {
  item: BaseItemDto;
  disabled?: boolean;
}

export const TVPlayedButton: React.FC<TVPlayedButtonProps> = ({
  item,
  disabled,
}) => {
  const { t } = useTranslation();
  const serverPlayed = item.UserData?.Played ?? false;
  // The page may hold the item under a key the optimistic update does not
  // reach (a series page's own query): the button follows the press at once
  // and the server's answer when it lands.
  const [pressed, setPressed] = useState<boolean | null>(null);
  useEffect(() => setPressed(null), [serverPlayed]);
  const isPlayed = pressed ?? serverPlayed;
  const toggle = useMarkAsPlayed([item]);

  return (
    <TVButton
      onPress={() => {
        setPressed(!isPlayed);
        toggle(!isPlayed);
      }}
      variant='glass'
      square
      label={t("item_card.actions.watched")}
      disabled={disabled}
    >
      <Ionicons
        name={isPlayed ? "checkmark-circle" : "checkmark-circle-outline"}
        size={scaleSize(28)}
        // Lit in the soft green the watched cards wear.
        color={isPlayed ? Colors.watchedSoft : "#FFFFFF"}
      />
    </TVButton>
  );
};
