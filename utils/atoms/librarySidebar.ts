import { atom } from "jotai";

/**
 * The library the Libraries tab shows. Shared, because the sidebar beside a
 * music or book library picks it from a page of its own.
 */
export const selectedLibraryIdAtom = atom<string | undefined>(undefined);
