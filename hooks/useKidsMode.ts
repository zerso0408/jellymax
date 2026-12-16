import { useAtomValue } from "jotai";
import { userAtom } from "@/utils/atoms/api";
import { isKidsProfile } from "@/utils/kidsMode";

/** Whether the signed in profile is a kids profile, see `isKidsProfile`. */
export const useKidsMode = (): boolean => isKidsProfile(useAtomValue(userAtom));
