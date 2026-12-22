import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import {
  WEB_PLAYER_VOLUME_AFTER_SILENCE,
  WEB_PLAYER_VOLUME_KEY,
} from "@/constants/WebPlayer";
import { storage } from "@/utils/mmkv";
import { store } from "@/utils/store";

/**
 * The player's own volume in a browser and the desktop app, 0 to 1. A page
 * cannot reach the system's volume, which the phones' slider sets.
 */
export const webPlayerVolumeAtom = atomWithStorage<number>(
  WEB_PLAYER_VOLUME_KEY,
  1,
  {
    getItem: (key, initialValue) => storage.getNumber(key) ?? initialValue,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => {
      storage.remove(key);
    },
  },
  { getOnInit: true },
);

/** Not kept across starts: a film that begins without sound looks broken. */
export const webPlayerMutedAtom = atom(false);

export const getWebPlayerVolume = async () => store.get(webPlayerVolumeAtom);

/** Sets the volume; turning it up also ends a mute. */
export const setWebPlayerVolume = (volume: number) => {
  const next = Math.min(1, Math.max(0, volume));
  store.set(webPlayerVolumeAtom, next);
  if (next > 0) store.set(webPlayerMutedAtom, false);
};

export const setWebPlayerMuted = (muted: boolean) =>
  store.set(webPlayerMutedAtom, muted);

/** Mutes, or brings the sound back, also from a slider at the very bottom. */
export const toggleWebPlayerMute = () => {
  if (store.get(webPlayerVolumeAtom) <= 0) {
    setWebPlayerVolume(WEB_PLAYER_VOLUME_AFTER_SILENCE);
    return;
  }
  setWebPlayerMuted(!store.get(webPlayerMutedAtom));
};
