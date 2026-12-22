import {
  WEB_PLAYER_VOLUME_AFTER_SILENCE,
  WEB_PLAYER_VOLUME_KEY,
} from "@/constants/WebPlayer";
import { storage } from "@/utils/mmkv";
import { store } from "@/utils/store";
import {
  getWebPlayerVolume,
  setWebPlayerMuted,
  setWebPlayerVolume,
  toggleWebPlayerMute,
  webPlayerMutedAtom,
} from "./webPlayerVolume";

const muted = () => store.get(webPlayerMutedAtom);

beforeEach(() => {
  setWebPlayerVolume(1);
  setWebPlayerMuted(false);
});

test("keeps the volume in range and across starts", async () => {
  setWebPlayerVolume(1.4);
  expect(await getWebPlayerVolume()).toBe(1);
  setWebPlayerVolume(-1);
  expect(await getWebPlayerVolume()).toBe(0);
  setWebPlayerVolume(0.4);
  expect(storage.getNumber(WEB_PLAYER_VOLUME_KEY)).toBe(0.4);
});

test("a mute keeps the volume it comes back to", async () => {
  setWebPlayerVolume(0.4);
  toggleWebPlayerMute();
  expect(muted()).toBe(true);
  expect(await getWebPlayerVolume()).toBe(0.4);
  toggleWebPlayerMute();
  expect(muted()).toBe(false);
});

test("turning the volume up ends a mute", () => {
  toggleWebPlayerMute();
  setWebPlayerVolume(0.3);
  expect(muted()).toBe(false);
});

// Muting a silent player, and unmuting it, would both change nothing heard.
test("the button brings the sound back from a slider at the bottom", async () => {
  setWebPlayerVolume(0);
  toggleWebPlayerMute();
  expect(await getWebPlayerVolume()).toBe(WEB_PLAYER_VOLUME_AFTER_SILENCE);
  expect(muted()).toBe(false);
});
