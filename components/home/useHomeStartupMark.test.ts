import { renderHook } from "@testing-library/react-native";
import { HOME_READY_LOG_MESSAGE } from "@/constants/Logs";
import { writeInfoLog } from "@/utils/log";
import { markStartup, resetStartupMarks } from "@/utils/startupMarks";
import { resetHomeStartupMark, useHomeStartupMark } from "./useHomeStartupMark";

jest.mock("@/utils/log", () => ({ writeInfoLog: jest.fn() }));

const mockWriteInfoLog = jest.mocked(writeInfoLog);

const setStartupTiming = (timing: Record<string, number> | undefined) => {
  Object.defineProperty(performance, "rnStartupTiming", {
    configurable: true,
    get: () => timing,
  });
};

beforeEach(() => {
  resetHomeStartupMark();
  resetStartupMarks();
  mockWriteInfoLog.mockClear();
  jest.spyOn(global, "requestAnimationFrame").mockImplementation((callback) => {
    callback(0);
    return 0;
  });
  jest.spyOn(performance, "now").mockReturnValue(2500);
  setStartupTiming({
    startTime: 100,
    initializeRuntimeStart: 300,
    executeJavaScriptBundleEntryPointStart: 400,
    endTime: 900,
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("useHomeStartupMark", () => {
  test("logs nothing while Home is still loading", async () => {
    await renderHook(() => useHomeStartupMark(false));
    expect(mockWriteInfoLog).not.toHaveBeenCalled();
  });

  test("logs the time since each start-up mark once Home is ready", async () => {
    const { rerender } = await renderHook(
      ({ ready }: { ready: boolean }) => useHomeStartupMark(ready),
      { initialProps: { ready: false } },
    );
    await rerender({ ready: true });

    expect(mockWriteInfoLog).toHaveBeenCalledTimes(1);
    expect(mockWriteInfoLog).toHaveBeenCalledWith(HOME_READY_LOG_MESSAGE, {
      stagesSinceAppStartMs: {},
      sinceAppStartMs: 2400,
      sinceRuntimeStartMs: 2200,
      sinceBundleStartMs: 2100,
      sinceReactReadyMs: 1600,
      jsUptimeMs: 2500,
    });
  });

  // A second Home (after a sign-out, or a remount) is not a start-up.
  test("logs only the first ready Home of a launch", async () => {
    const first = await renderHook(() => useHomeStartupMark(true));
    await first.unmount();
    await renderHook(() => useHomeStartupMark(true));
    expect(mockWriteInfoLog).toHaveBeenCalledTimes(1);
  });

  // A mark React Native never set reads 0; subtracting it would report the
  // time since the clock's origin as a start-up time.
  test("leaves out marks React Native did not set", async () => {
    setStartupTiming({ startTime: 0, endTime: 900 });
    await renderHook(() => useHomeStartupMark(true));
    expect(mockWriteInfoLog).toHaveBeenCalledWith(
      HOME_READY_LOG_MESSAGE,
      expect.objectContaining({
        sinceAppStartMs: undefined,
        sinceReactReadyMs: 1600,
      }),
    );
  });

  test("still logs when the runtime has no start-up timing", async () => {
    setStartupTiming(undefined);
    await renderHook(() => useHomeStartupMark(true));
    expect(mockWriteInfoLog).toHaveBeenCalledWith(
      HOME_READY_LOG_MESSAGE,
      expect.objectContaining({ jsUptimeMs: 2500 }),
    );
  });

  test("carries each stage of the launch and Home's details", async () => {
    const now = jest.mocked(performance.now);
    now.mockReturnValue(600);
    markStartup("homeMounted");
    now.mockReturnValue(1800);
    markStartup("rowsKnown");
    now.mockReturnValue(2500);

    await renderHook(() =>
      useHomeStartupMark(true, { highPriorityRowsCached: 2 }),
    );

    expect(mockWriteInfoLog).toHaveBeenCalledWith(
      HOME_READY_LOG_MESSAGE,
      expect.objectContaining({
        highPriorityRowsCached: 2,
        stagesSinceAppStartMs: { homeMounted: 500, rowsKnown: 1700 },
      }),
    );
  });
});
