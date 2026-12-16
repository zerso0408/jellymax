import { useTranslation } from "react-i18next";
import { CardRow } from "@/components/cards/CardRow";
import { useSearchSuggestions } from "@/hooks/useSearchSuggestions";

/**
 * Titles from the user's own library on the empty search screen: films and
 * series picked at random, so there is always something real to open.
 */
export const SearchSuggestions: React.FC = () => {
  const { t } = useTranslation();
  const { data, isLoading } = useSearchSuggestions();
  return (
    <CardRow
      enableActionSheet
      title={t("search.suggestions")}
      items={data ?? []}
      kind='portrait'
      loading={isLoading}
      hideIfEmpty
    />
  );
};
