import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type { QueryFunction } from "@tanstack/react-query";
import { atom } from "jotai";

/**
 * A home row opened on its own page: what the row shows, and how to load it
 * in full. The loader is a closure over the session, so it travels in an
 * atom rather than in the route's params.
 */
export type HomeSectionPage = {
  title: string;
  queryKey: readonly unknown[];
  queryFn: QueryFunction<BaseItemDto[], any, number>;
  /** A page of the loader; a shorter page is the last. */
  pageSize: number;
  /** Wide cards for rows of episodes, as on the home row. */
  orientation?: "horizontal" | "vertical";
};

export const homeSectionPageAtom = atom<HomeSectionPage | null>(null);
