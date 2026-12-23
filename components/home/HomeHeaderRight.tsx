import { OutputButton } from "@/components/cast/OutputButton";
import { HeaderButtonGroup } from "@/components/common/HeaderButton";
import { NotificationCenterButton } from "@/components/notifications/NotificationCenterButton";
import { ProfileHeaderButton } from "@/components/profiles/ProfileHeaderButton";
import { SyncPlayButton } from "@/components/syncplay/SyncPlayButton";

/**
 * Home's trailing corner: what is used while watching, the notifications, and
 * the profile last. The bell draws nothing where the server keeps no list.
 */
export const HomeHeaderRight: React.FC = () => (
  <HeaderButtonGroup>
    <OutputButton />
    <SyncPlayButton />
    <NotificationCenterButton />
    <ProfileHeaderButton />
  </HeaderButtonGroup>
);
