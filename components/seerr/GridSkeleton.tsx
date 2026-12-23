import { View } from "react-native";
import { POSTER_ASPECT_RATIO } from "@/constants/Values";

interface Props {
  index: number;
  /** A third of a phone's width when left out. */
  width?: number;
}
// Dev note might be a good idea to standardize skeletons across the app and have one "file" for it.
export const GridSkeleton: React.FC<Props> = ({ index, width }) => {
  return (
    <View
      key={index}
      className='flex flex-col mr-2 h-auto'
      style={{ width: width ?? "30.5%" }}
    >
      <View
        className='relative rounded-lg overflow-hidden border border-neutral-900 w-full mt-4 bg-neutral-800'
        // As a style: the browser build drops the ratio's class.
        style={{ aspectRatio: POSTER_ASPECT_RATIO }}
      />
      <View className='mt-2 flex flex-col w-full'>
        <View className='h-4 bg-neutral-800 rounded mb-1' />
        <View className='h-3 bg-neutral-800 rounded w-1/2' />
      </View>
    </View>
  );
};
