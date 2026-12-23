import type { GroupInput } from "../MpvPlayer.types";
import type { WebPlayerEngine } from "./engine";

/**
 * The engine as the keyboard and the system's media controls see it. In a
 * SyncPlay group what they ask is for everyone: it goes to the group, and
 * comes back to the engine as the group's command.
 */
export const withGroupInput = (
  engine: WebPlayerEngine,
  groupInput: () => GroupInput | undefined,
): WebPlayerEngine => ({
  ...engine,
  play: async () => {
    const group = groupInput();
    if (group) group.play();
    else await engine.play();
  },
  pause: async () => {
    const group = groupInput();
    if (group) group.pause();
    else await engine.pause();
  },
  seekTo: async (seconds) => {
    const group = groupInput();
    if (group) group.seek(Math.max(0, seconds) * 1000);
    else await engine.seekTo(seconds);
  },
  seekBy: async (seconds) => {
    const group = groupInput();
    if (!group) {
      await engine.seekBy(seconds);
      return;
    }
    const position = await engine.getCurrentPosition();
    group.seek(Math.max(0, position + seconds) * 1000);
  },
});
