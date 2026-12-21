import { useTranslation } from "react-i18next";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";

/** Tint of a header icon whose button cannot be pressed right now. */
const DISABLED_TINT = "#737373";

interface Props {
  /** Only for a list whose order means something: a playlist. */
  onPlayAll?: () => void;
  onShuffle: () => void;
  /** Nothing to queue, or a queue is already being fetched. */
  disabled: boolean;
  /** More header buttons, kept in the same group so the spacing stays even. */
  children?: React.ReactNode;
  /** A button ahead of the others, which can come and go without moving them. */
  leading?: React.ReactNode;
}

/** Shuffle, and for a playlist Play All, for the header of a library page. */
export const LibraryPlayButtons: React.FC<Props> = ({
  onPlayAll,
  onShuffle,
  disabled,
  children,
  leading,
}) => {
  const { t } = useTranslation();
  const tintColor = disabled ? DISABLED_TINT : "white";

  return (
    <HeaderButtonGroup>
      {leading}
      {onPlayAll ? (
        <HeaderButton
          onPress={onPlayAll}
          disabled={disabled}
          accessibilityRole='button'
          accessibilityLabel={t("library.play_all")}
        >
          <HeaderIcon name='play' tintColor={tintColor} />
        </HeaderButton>
      ) : null}
      <HeaderButton
        onPress={onShuffle}
        disabled={disabled}
        accessibilityRole='button'
        accessibilityLabel={t("player.shuffle")}
      >
        <HeaderIcon name='shuffle' tintColor={tintColor} />
      </HeaderButton>
      {children}
    </HeaderButtonGroup>
  );
};
