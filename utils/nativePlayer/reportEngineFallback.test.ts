import * as Sentry from "@sentry/react-native";
import { writeToLog } from "@/utils/log";
import { reportEngineFallback } from "./reportEngineFallback";

jest.mock("@/utils/log", () => ({ writeToLog: jest.fn() }));

const scope = {
  setLevel: jest.fn(),
  setTag: jest.fn(),
  setContext: jest.fn(),
  setFingerprint: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .spyOn(Sentry, "withScope")
    .mockImplementation((callback) => callback(scope as never));
  jest.spyOn(Sentry, "captureMessage").mockImplementation(() => "id");
});

const fallback = {
  from: "aether" as const,
  to: "mpv" as const,
  kind: "decoderUnavailable",
  message: "No decoder for this stream",
  route: "native",
  videoCodec: "hevc",
  videoFormat: "dolbyVision",
  dolbyVisionProfile: 7,
  beforeFirstFrame: true,
  engineVersion: "7.84.0",
  position: 12,
};

describe("reportEngineFallback", () => {
  test("one Sentry issue per failure kind, codec and range", () => {
    reportEngineFallback(fallback, {
      container: "mkv",
      videoRangeType: "DOVIWithHDR10",
      playMethod: "DirectPlay",
    });
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "AetherEngine fell back to mpv: decoderUnavailable",
    );
    expect(scope.setLevel).toHaveBeenCalledWith("warning");
    expect(scope.setFingerprint).toHaveBeenCalledWith([
      "aether-fallback",
      "decoderUnavailable",
      "hevc",
      "DOVIWithHDR10",
    ]);
    expect(scope.setTag).toHaveBeenCalledWith("media.container", "mkv");
    expect(scope.setTag).toHaveBeenCalledWith("aether.route", "native");
  });

  test("the app log gets the same details, so a TestFlight user can send it", () => {
    reportEngineFallback(fallback);
    expect(writeToLog).toHaveBeenCalledWith(
      "WARN",
      "AetherEngine could not play this item, mpv took over",
      expect.objectContaining({
        kind: "decoderUnavailable",
        videoCodec: "hevc",
        dolbyVisionProfile: 7,
      }),
    );
  });

  test("nothing that names the server, the item or the stream is sent", () => {
    reportEngineFallback(fallback, { container: "mkv" });
    const sent = JSON.stringify([
      scope.setContext.mock.calls,
      scope.setTag.mock.calls,
    ]);
    expect(sent).not.toMatch(/https?:|api_key|ApiKey|itemId/i);
  });
});
