import * as Sheets from "@gorhom/bottom-sheet";
import { Platform } from "react-native";
import * as Dialogs from "../web/bottom-sheet";

/**
 * @gorhom/bottom-sheet on iOS (metro.config.js, IOS_STAND_INS): the iPad opens
 * every sheet as a window in the middle, as the desktop app does
 * (packages/web/bottom-sheet.tsx); a sheet from the bottom edge spanned its
 * whole screen. The iPhone keeps the sheets. Chosen once: the device does not
 * change, and a component swapped while open would lose its state.
 */
const dialogs = Platform.OS === "ios" && Platform.isPad && !Platform.isTV;
const pick = (dialogs ? Dialogs : Sheets) as typeof Sheets;

export const BottomSheetModal = pick.BottomSheetModal;
export const BottomSheetModalProvider = pick.BottomSheetModalProvider;
export const BottomSheetBackdrop = pick.BottomSheetBackdrop;
export const BottomSheetView = pick.BottomSheetView;
export const BottomSheetScrollView = pick.BottomSheetScrollView;
export const BottomSheetFlatList = pick.BottomSheetFlatList;
export const BottomSheetTextInput = pick.BottomSheetTextInput;
