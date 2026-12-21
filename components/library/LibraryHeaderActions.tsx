import { useTranslation } from "react-i18next";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";

/** Tint of a header icon whose button cannot be pressed right now. */
const DISABLED_TINT = "#737373";

interface Props {
  /** Back to the top of the list, while it is scrolled down. */
  onScrollToTop?: () => void;
  /** A show library's episodes still to air. */
  onUpcoming?: () => void;
  /** Only for a list whose order means something: a playlist. */
  onPlayAll?: () => void;
  onShuffle?: () => void;
  /** Nothing to queue, or a queue is already being fetched. */
  queueDisabled?: boolean;
  /** A random title of the list. */
  onSuggest?: () => void;
  suggestDisabled?: boolean;
  /** More buttons, after these: a playlist's menu. */
  children?: React.ReactNode;
}

/**
 * The header buttons of a library's page, the same on Recommended and on
 * Browse: switching between the two must not move the title. The arrow comes
 * first, so the others stay where they are when it comes and goes.
 */
export const LibraryHeaderActions: React.FC<Props> = ({
  onScrollToTop,
  onUpcoming,
  onPlayAll,
  onShuffle,
  queueDisabled = false,
  onSuggest,
  suggestDisabled = false,
  children,
}) => {
  const { t } = useTranslation();
  const queueTint = queueDisabled ? DISABLED_TINT : "white";
  return (
    <HeaderButtonGroup>
      {onScrollToTop ? (
        <HeaderButton
          onPress={onScrollToTop}
          accessibilityRole='button'
          accessibilityLabel={t("library.scroll_to_top")}
        >
          <HeaderIcon name='toTop' />
        </HeaderButton>
      ) : null}
      {onUpcoming ? (
        <HeaderButton
          onPress={onUpcoming}
          accessibilityRole='button'
          accessibilityLabel={t("upcoming.title")}
        >
          <HeaderIcon name='upcoming' />
        </HeaderButton>
      ) : null}
      {onPlayAll ? (
        <HeaderButton
          onPress={onPlayAll}
          disabled={queueDisabled}
          accessibilityRole='button'
          accessibilityLabel={t("library.play_all")}
        >
          <HeaderIcon name='play' tintColor={queueTint} />
        </HeaderButton>
      ) : null}
      {onShuffle ? (
        <HeaderButton
          onPress={onShuffle}
          disabled={queueDisabled}
          accessibilityRole='button'
          accessibilityLabel={t("player.shuffle")}
        >
          <HeaderIcon name='shuffle' tintColor={queueTint} />
        </HeaderButton>
      ) : null}
      {onSuggest ? (
        <HeaderButton
          onPress={onSuggest}
          disabled={suggestDisabled}
          accessibilityRole='button'
          accessibilityLabel={t("library.suggest.button")}
        >
          <HeaderIcon
            name='suggest'
            tintColor={suggestDisabled ? DISABLED_TINT : "white"}
          />
        </HeaderButton>
      ) : null}
      {children}
    </HeaderButtonGroup>
  );
};
