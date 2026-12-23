import { useAtomValue } from "jotai";
import { View } from "react-native";
import { LibraryPage } from "@/app/(auth)/(tabs)/(libraries)/[libraryId]";
import { Loader } from "@/components/Loader";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";
import { LibraryHome } from "./LibraryHome";
import { LibrarySidebarFrame } from "./LibrarySidebar";

/**
 * The Libraries tab beside the app's sidebar (a wide iPad, a browser or
 * desktop window): the library picked there, in place.
 */
export const LibrarySidebarHome: React.FC = () => {
  const { libraries, isLoading } = useUserLibraries();
  const selectedId = useAtomValue(selectedLibraryIdAtom);
  const selected =
    libraries.find((library) => library.Id === selectedId) ??
    libraries.find(opensInLibraryTab);

  return (
    <LibrarySidebarFrame>
      {selected?.Id ? (
        <LibraryHome
          key={selected.Id}
          libraryId={selected.Id}
          renderList={({ key, ...props }) => (
            <LibraryPage key={key} {...props} />
          )}
        />
      ) : (
        <View className='flex-1 items-center justify-center'>
          {isLoading && <Loader />}
        </View>
      )}
    </LibrarySidebarFrame>
  );
};
