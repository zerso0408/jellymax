import { useSegments } from "expo-router";
import { useLayoutEffect } from "react";
import { noteSegments } from "@/utils/currentTab";

/**
 * Notes the route for `currentTab()`. A component of its own, since it renders
 * on every navigation and nothing else should.
 */
export const CurrentTabNote = () => {
  const segments = useSegments();
  useLayoutEffect(() => noteSegments(segments), [segments]);
  return null;
};
