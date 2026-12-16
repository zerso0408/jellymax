import { renderHook } from "@testing-library/react-native";
import { Permission } from "@/utils/seerr/permissions";
import { MediaType } from "@/utils/seerr/types";
import { useSeerrQuickRequest } from "./useSeerrQuickRequest";

const mockPush = jest.fn();
const mockRequestMedia = jest.fn();
const mockShowSheet = jest.fn();
let mockPermissions = 0;

jest.mock("expo-router", () => ({
  useSegments: () => ["(auth)", "(tabs)", "(search)"],
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: mockPush }),
}));
jest.mock("@/hooks/useActionSheet", () => ({
  useActionSheet: () => ({ showActionSheetWithOptions: mockShowSheet }),
}));
jest.mock("@/hooks/useSeerr", () => ({
  useSeerr: () => ({
    seerrUser: { id: 7, permissions: mockPermissions },
    requestMedia: mockRequestMedia,
  }),
}));

const movie = {
  item: { id: 11 } as never,
  title: "Dune",
  year: 2026,
  posterSrc: "poster",
  mediaType: MediaType.MOVIE,
  canRequest: true,
};

beforeEach(() => {
  mockPush.mockReset();
  mockRequestMedia.mockReset();
  mockShowSheet.mockReset();
  mockPermissions = 0;
});

describe("useSeerrQuickRequest", () => {
  test("a movie goes out at once for someone with no request options", async () => {
    const { result } = await renderHook(() => useSeerrQuickRequest());
    result.current.request(movie);
    expect(mockRequestMedia).toHaveBeenCalledWith("Dune", {
      mediaId: 11,
      mediaType: MediaType.MOVIE,
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  test("a series opens its page with the request sheet up", async () => {
    const { result } = await renderHook(() => useSeerrQuickRequest());
    result.current.request({ ...movie, mediaType: MediaType.TV });
    expect(mockRequestMedia).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: "/(auth)/(tabs)/(search)/seerr/page",
        params: expect.objectContaining({ autoRequest: "true", id: 11 }),
      }),
    );
  });

  test("so does a movie for someone who picks the request's options", async () => {
    mockPermissions = Permission.REQUEST_ADVANCED;
    const { result } = await renderHook(() => useSeerrQuickRequest());
    result.current.request(movie);
    expect(mockRequestMedia).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalled();
  });

  test("the menu offers a request only when one can be made", async () => {
    const { result } = await renderHook(() => useSeerrQuickRequest());
    result.current.showMenu({ ...movie, canRequest: false });
    const [{ options }, callback] = mockShowSheet.mock.calls[0];
    expect(options).toEqual(["seerr.details", "common.cancel"]);

    callback(0);
    expect(mockRequestMedia).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.not.objectContaining({ autoRequest: "true" }),
      }),
    );
  });

  test("the menu's first row requests", async () => {
    const { result } = await renderHook(() => useSeerrQuickRequest());
    result.current.showMenu(movie);
    const [{ options }, callback] = mockShowSheet.mock.calls[0];
    expect(options[0]).toBe("seerr.request_button");
    callback(0);
    expect(mockRequestMedia).toHaveBeenCalled();
  });
});
