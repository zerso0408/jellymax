import { fireEvent, render, screen } from "@testing-library/react-native";
import { stubReactNative } from "@/test-utils/reactNative";

// On an Apple device the group is one length, whichever engine plays.
let mockSettings: Record<string, unknown> = {};
let mockPluginSettings: Record<string, unknown> | undefined;
const mockUpdateSettings = jest.fn();
jest.mock("@/utils/atoms/settings", () => ({
  ...jest.requireActual("@/utils/atoms/settings"),
  useSettings: () => ({
    settings: mockSettings,
    updateSettings: mockUpdateSettings,
    pluginSettings: mockPluginSettings,
  }),
}));
// PlatformDropdown drags in @gorhom/bottom-sheet → reanimated → native
// worklets, which has no jest surface. The dropdown's open behavior isn't
// what this spec tests: rendering the trigger inline is faithful to it.
jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
jest.mock("@/components/BitrateSelector", () => ({
  BITRATES: [{ key: "Max", value: undefined }],
}));
jest.mock("@/utils/atoms/api", () => ({
  apiAtom: jest.requireActual("jotai").atom(null),
  userAtom: jest.requireActual("jotai").atom(null),
}));
jest.mock("@/utils/log", () => ({
  writeToLog: () => undefined,
  logAndCaptureError: () => undefined,
  writeInfoLog: () => undefined,
  writeErrorLog: () => undefined,
  writeDebugLog: () => undefined,
  readFromLog: () => [],
  useLog: () => ({ logs: [], clearLogs: () => undefined }),
  LogProvider: ({ children }: { children: unknown }) => children,
  default: jest.requireActual("jotai").atom([]),
}));

stubReactNative({ OS: "ios" });

// Required after the platform is set, not imported: the settings module
// reads Platform once, when the module is evaluated.
const { VideoPlayer } =
  require("@/utils/atoms/settings") as typeof import("@/utils/atoms/settings");
const { MpvBufferSettings } =
  require("./MpvBufferSettings") as typeof import("./MpvBufferSettings");

describe("MpvBufferSettings on an iPhone", () => {
  beforeEach(() => {
    mockSettings = {};
    mockPluginSettings = undefined;
    mockUpdateSettings.mockClear();
  });

  test.each([
    ["the native player", VideoPlayer.Native],
    ["the classic player", VideoPlayer.MPV],
  ])("shows the one length for %s", async (_name, videoPlayer) => {
    mockSettings = { videoPlayer };
    await render(<MpvBufferSettings />);

    expect(screen.getByText("5 min")).toBeTruthy();
    expect(
      screen.queryByText("home.settings.buffer.max_cache_size"),
    ).toBeNull();
  });

  test("changes it by a minute", async () => {
    mockSettings = { bufferMinutes: 5 };
    await render(<MpvBufferSettings />);
    await fireEvent.press(screen.getByText("+"));

    expect(mockUpdateSettings).toHaveBeenCalledWith({ bufferMinutes: 6 });
  });

  test("stops at ten minutes", async () => {
    mockSettings = { bufferMinutes: 10 };
    await render(<MpvBufferSettings />);
    await fireEvent.press(screen.getByText("+"));

    expect(mockUpdateSettings).toHaveBeenCalledWith({ bufferMinutes: 10 });
  });

  test("cannot be changed while the server locks it", async () => {
    mockPluginSettings = { bufferMinutes: { locked: true, value: 5 } };
    await render(<MpvBufferSettings />);
    await fireEvent.press(screen.getByText("+"));

    expect(mockUpdateSettings).not.toHaveBeenCalled();
  });
});
