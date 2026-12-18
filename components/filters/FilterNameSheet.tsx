import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/Button";
import { SheetView } from "@/components/common/SheetContent";
import { Text } from "@/components/common/Text";

/** Asks what a saved filter is called, starting from a name made of its picks. */
export const FilterNameSheet: React.FC<{
  initialName: string;
  onSave: (name: string) => void;
}> = ({ initialName, onSave }) => {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const save = () => {
    if (trimmed) onSave(trimmed);
  };
  return (
    <SheetView>
      <Text className='font-bold text-2xl'>{t("library.saved.save")}</Text>
      <Text className='text-sm text-neutral-400 mt-1 mb-4'>
        {t("library.saved.hint")}
      </Text>
      <BottomSheetTextInput
        testID='filter-name'
        accessibilityLabel={t("library.saved.name")}
        placeholder={t("library.saved.name")}
        placeholderTextColor='#737373'
        value={name}
        onChangeText={setName}
        autoFocus
        clearButtonMode='while-editing'
        returnKeyType='done'
        onSubmitEditing={save}
        style={{
          backgroundColor: "#262626",
          borderRadius: 12,
          paddingHorizontal: 16,
          paddingVertical: 14,
          fontSize: 16,
          color: "white",
          marginBottom: 16,
        }}
      />
      <Button onPress={save} disabled={!trimmed}>
        {t("library.saved.save")}
      </Button>
    </SheetView>
  );
};
