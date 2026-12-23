import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { skipToken, useQuery } from "@tanstack/react-query";
import { TouchableOpacity, View, type ViewProps } from "react-native";
import { GlassChip } from "@/components/common/GlassChip";
import { hasLiquidGlass } from "@/components/common/GlassSurface";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { FilterSheetContent } from "./FilterSheetContent";

interface FilterButtonProps<T> extends ViewProps {
  id: string;
  queryKey: string;
  values: T[];
  title: string;
  set: (value: T[]) => void;
  renderItemLabel: (item: T) => string;
  multiple?: boolean;
  icon?: "filter" | "sort";
  /**
   * A chip in a row of chips, or a row of the library's filter menu, with
   * what is picked beside its title.
   */
  variant?: "chip" | "row";
}

// One or the other: a chip given neither would render and never open.
type FilterSource<T> =
  | { queryFn: (params: any) => Promise<any>; options?: undefined }
  // Options the caller already holds. The query is skipped.
  | { options: T[]; queryFn?: undefined };

export const FilterButton = <T,>({
  id,
  queryFn,
  options,
  queryKey,
  set,
  values, // selected values
  title,
  renderItemLabel,
  multiple = false,
  icon = "filter",
  variant = "chip",
  ...props
}: FilterButtonProps<T> & FilterSource<T>) => {
  const { showModal, hideModal } = useGlobalModal();

  const { data } = useQuery<T[]>({
    queryKey: ["filters", title, queryKey, id],
    // Not undefined: React Query logs a missing queryFn on every render, even
    // for a disabled query. The token also disables it.
    queryFn: queryFn ?? skipToken,
    staleTime: 0,
    enabled: !!id && !!queryFn && !!queryKey,
  });
  const filters = options ?? data;

  const openSheet = () => {
    if (!filters?.length) return;
    showModal(
      <FilterSheetContent<T>
        title={title}
        data={filters}
        initialValues={values}
        set={set}
        renderItemLabel={renderItemLabel}
        multiple={multiple}
        onClose={hideModal}
      />,
      // No snap points: the sheet grows with its options and stops at the
      // shared ceiling, so a two-entry sort order opens small.
    );
  };

  if (variant === "row") {
    const picked = values.map(renderItemLabel).join(", ");
    return (
      <TouchableOpacity
        onPress={openSheet}
        accessibilityRole='button'
        accessibilityLabel={title}
        accessibilityValue={{ text: picked }}
        disabled={filters?.length === 0}
        className={`flex-row items-center px-4 py-3.5 ${
          filters?.length === 0 ? "opacity-40" : ""
        }`}
      >
        <Text className='text-base'>{title}</Text>
        <Text
          numberOfLines={1}
          className='flex-1 text-right text-accent-400 ml-4 mr-2'
        >
          {picked}
        </Text>
        <Ionicons name='chevron-forward' size={16} color='#737373' />
      </TouchableOpacity>
    );
  }

  const selected = values.length > 0;
  const label = (
    <>
      <Text
        className={`
          ${selected ? "text-black" : "text-neutral-100"}
          text-xs font-semibold`}
      >
        {title}
      </Text>
      {icon === "filter" ? (
        <Ionicons
          name='filter'
          size={14}
          color={selected ? Colors.onPrimary : "white"}
          style={{ opacity: 0.5 }}
        />
      ) : (
        <FontAwesome
          name='sort'
          size={14}
          color={selected ? Colors.onPrimary : "white"}
          style={{ opacity: 0.5 }}
        />
      )}
    </>
  );

  return (
    <TouchableOpacity onPress={openSheet}>
      {!selected && hasLiquidGlass ? (
        // On iOS 26 a chip not in use is glass, as the library's Filter
        // chip; one in use keeps the accent fill.
        <GlassChip style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
          {/* An empty filter dims its label: a glass view with any opacity
              draws light grey. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              opacity: filters?.length === 0 ? 0.5 : 1,
            }}
          >
            {label}
          </View>
        </GlassChip>
      ) : (
        <View
          className={`
            px-3 py-1.5 rounded-full flex flex-row items-center space-x-1
            ${
              selected
                ? "bg-accent-600  border border-accent-700"
                : "bg-neutral-900 border border-neutral-900"
            }
            ${filters?.length === 0 ? "opacity-50" : ""}
          `}
          {...props}
        >
          {label}
        </View>
      )}
    </TouchableOpacity>
  );
};
