import { act, renderHook } from "@testing-library/react-native";
import { Provider } from "jotai";
import type { PropsWithChildren } from "react";
import { stubReactNative } from "@/test-utils/reactNative";
import {
  setWebPlayerMuted,
  setWebPlayerVolume,
  toggleWebPlayerMute,
} from "@/utils/atoms/webPlayerVolume";
import { store } from "@/utils/store";
import { useMuteState } from "./useMuteState";

jest.mock("@/modules", () => ({
  addSystemVolumeListener: () => ({ remove: () => {} }),
  getSystemVolume: () => 1,
  isSystemVolumeAvailable: () => false,
  isSystemVolumeFixed: () => true,
}));

const wrapper = ({ children }: PropsWithChildren) => (
  <Provider store={store}>{children}</Provider>
);
const setMute = jest.fn(async () => {});
const mount = () =>
  renderHook(
    () => useMuteState({ playerRef: { current: { setMute } as any } }),
    { wrapper },
  );

beforeEach(() => {
  setMute.mockClear();
  setWebPlayerVolume(1);
  setWebPlayerMuted(false);
});

describe("useMuteState on web", () => {
  beforeEach(() => stubReactNative({ OS: "web" }));

  // The bar and the M key mute past this hook, which reports it to the server.
  test("follows the bar's mute and its slider at the bottom", async () => {
    const { result } = await mount();
    expect(result.current.isMuted).toBe(false);

    await act(async () => toggleWebPlayerMute());
    expect(result.current.isMuted).toBe(true);

    await act(async () => setWebPlayerVolume(0.5));
    expect(result.current.isMuted).toBe(false);

    await act(async () => setWebPlayerVolume(0));
    expect(result.current.isMuted).toBe(true);
  });

  test("a remote command toggles the same mute", async () => {
    const { result } = await mount();
    await act(async () => result.current.toggleMute());
    expect(result.current.playerMuted).toBe(true);
    await act(async () => result.current.toggleMute());
    expect(result.current.playerMuted).toBe(false);
  });
});

test("on a phone the web's volume counts for nothing", async () => {
  stubReactNative({ OS: "ios" });
  const { result } = await mount();
  await act(async () => toggleWebPlayerMute());
  expect(result.current.isMuted).toBe(false);

  await act(async () => result.current.toggleMute());
  expect(setMute).toHaveBeenCalledWith(true);
  expect(result.current.isMuted).toBe(true);
});
