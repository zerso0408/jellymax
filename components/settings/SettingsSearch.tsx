import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, TouchableOpacity, View } from "react-native";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import {
  SETTINGS_SEARCH_LIMIT,
  type SettingsCategory,
} from "@/constants/SettingsSearch";
import useRouter from "@/hooks/useAppRouter";
import { searchSettings } from "@/utils/settingsSearch";

/** The field's height, a pill on Liquid Glass. */
const SEARCH_FIELD_HEIGHT = 40;

export const SettingsSearchField: React.FC<{
  value: string;
  onChange: (text: string) => void;
}> = ({ value, onChange }) => {
  const { t } = useTranslation();
  // On iOS 26 the glass pill of the library's search fields, its grey
  // lightened to read on the glass.
  const grey = hasLiquidGlass ? "rgba(255,255,255,0.6)" : "#8E8D91";
  const field = (
    <>
      <Ionicons name='search' size={18} color={grey} />
      <TextInput
        testID='settings-search'
        value={value}
        onChangeText={onChange}
        placeholder={t("home.settings.search.placeholder")}
        placeholderTextColor={grey}
        autoCorrect={false}
        returnKeyType='search'
        className='flex-1 ml-2 text-white text-base'
        // A browser's text field has a width of its own, past the web's sidebar.
        style={{ minWidth: 0 }}
      />
      {value.length > 0 && (
        <TouchableOpacity
          accessibilityRole='button'
          accessibilityLabel={t("home.settings.search.clear")}
          onPress={() => onChange("")}
          hitSlop={8}
        >
          <Ionicons name='close-circle' size={18} color={grey} />
        </TouchableOpacity>
      )}
    </>
  );
  if (hasLiquidGlass)
    return (
      <GlassSurface
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: SEARCH_FIELD_HEIGHT,
          borderRadius: SEARCH_FIELD_HEIGHT / 2,
          paddingHorizontal: 14,
          marginBottom: 16,
        }}
      >
        {field}
      </GlassSurface>
    );
  return (
    <View className='flex flex-row items-center rounded-xl bg-neutral-900 px-3 h-10 mb-4'>
      {field}
    </View>
  );
};

/** The settings a query finds, each opening the screen it is on. */
export const SettingsSearchResults: React.FC<{
  query: string;
  categories: readonly SettingsCategory[];
  /** In place of pushing the screen. */
  onOpen?: (category: SettingsCategory) => void;
}> = ({ query, categories, onOpen }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const hits = useMemo(
    () => searchSettings(query, categories, t, SETTINGS_SEARCH_LIMIT),
    [query, categories, t],
  );

  if (hits.length === 0)
    return (
      <Text className='text-neutral-400 text-center mt-8'>
        {t("home.settings.search.no_results", { query: query.trim() })}
      </Text>
    );

  return (
    <ListGroup>
      {hits.map((hit) => (
        <ListItem
          key={`${hit.category.id}-${hit.titleKey}`}
          icon={hit.category.icon}
          iconBackground={hit.category.color}
          title={t(hit.titleKey)}
          subtitle={
            hit.titleKey === hit.category.titleKey
              ? undefined
              : t(hit.category.titleKey)
          }
          showArrow
          onPress={() =>
            onOpen
              ? onOpen(hit.category)
              : router.push(hit.category.route as never)
          }
        />
      ))}
    </ListGroup>
  );
};
