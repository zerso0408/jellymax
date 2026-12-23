import { createContext, useContext } from "react";
import { useWindowDimensions } from "react-native";

/**
 * The page's share of the window beside the app's sidebar (AppSidebarFrame),
 * and the window's own width; null where no sidebar stands. In a browser the
 * pages in it get `paneWidth` for the window's width
 * (`packages/web/useWindowDimensions.ts`), so every grid, picture and
 * breakpoint goes by the room there is.
 */
export const PaneWindowContext = createContext<{
  paneWidth: number;
  windowWidth: number;
} | null>(null);

/** The whole window's width, inside the pane too: whether a sidebar fits. */
export const useFullWindowWidth = () => {
  const { width } = useWindowDimensions();
  return useContext(PaneWindowContext)?.windowWidth ?? width;
};
