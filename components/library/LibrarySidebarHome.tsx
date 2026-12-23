import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtom } from "jotai";
import { useCallback } from "react";
import { View } from "react-native";
import { LibraryPage } from "@/app/(auth)/(tabs)/(libraries)/[libraryId]";
import { itemRouter } from "@/components/common/TouchableItemRouter";
import { Loader } from "@/components/Loader";
import useRouter from "@/hooks/useAppRouter";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";
import { LibraryHome } from "./LibraryHome";
import { LibrarySidebarFrame } from "./LibrarySidebar";

/**
 * The Libraries tab beside the sidebar (a wide iPad, a browser or desktop
 * window): the libraries down the left and the one picked beside them, in
 * place. Music, books and Live TV open their own screens, as from the list.
 */
export const LibrarySidebarHome: React.FC = () => {
  const router = useRouter();
  const { libraries, isLoading } = useUserLibraries();
  const [selectedId, setSelectedId] = useAtom(selectedLibraryIdAtom);
  const selected =
    libraries.find((library) => library.Id === selectedId) ??
    libraries.find(opensInLibraryTab);

  const pick = useCallback(
    (library: BaseItemDto) => {
      if (!opensInLibraryTab(library)) {
        router.push(itemRouter(library, "(libraries)") as never);
        return;
      }
      setSelectedId(library.Id!);
    },
    [router, setSelectedId],
  );

  return (
    <LibrarySidebarFrame selectedId={selected?.Id} onPick={pick}>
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
