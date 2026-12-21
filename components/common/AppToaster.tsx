import { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { Toaster } from "sonner-native";
import { toastSideMargin } from "@/utils/toastLayout";

/**
 * The app's toasts. Its own component, so a window resize re-renders only it
 * and not the root layout around it.
 */
export const AppToaster = () => {
  const { width: windowWidth } = useWindowDimensions();
  const toastOptions = useMemo(
    () => ({
      style: {
        backgroundColor: "#262626",
        borderColor: "#363639",
        borderWidth: 1,
        marginHorizontal: toastSideMargin(windowWidth),
      },
      titleStyle: {
        color: "white",
      },
    }),
    [windowWidth],
  );
  return <Toaster duration={4000} toastOptions={toastOptions} closeButton />;
};
