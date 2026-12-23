import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { WebDialogHeader } from "@/components/common/WebDialogHeader";
import { AddProfileForm } from "./AddProfileForm";

interface Props {
  onClose: () => void;
  /** Added and signed in. */
  onDone: () => void;
}

/** Adding a profile over the picker, in the browser and the desktop app. */
export const AddProfileDialog: React.FC<Props> = ({ onClose, onDone }) => {
  const { t } = useTranslation();
  return (
    <View testID='add-profile-dialog' style={{ flexShrink: 1 }}>
      <WebDialogHeader title={t("profiles.add")} onClose={onClose} />
      <AddProfileForm onDone={onDone} />
    </View>
  );
};
