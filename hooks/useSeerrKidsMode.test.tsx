import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import type { ReactNode } from "react";
import { SEERR_USER_STORAGE_KEY } from "@/constants/Seerr";
import { userAtom } from "@/utils/atoms/api";
import { storage } from "@/utils/mmkv";

jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { seerrServerUrl: "https://seerr.test", seerrApiKey: "key" },
    updateSettings: jest.fn(),
  }),
}));
jest.mock("@/hooks/useNetworkAwareQueryClient", () => ({
  useNetworkAwareQueryClient: () => ({
    removeQueries: jest.fn(),
    invalidateQueries: jest.fn(),
  }),
}));

// Read before the hook module loads: its user atom starts from storage.
storage.set(SEERR_USER_STORAGE_KEY, JSON.stringify({ id: 7 }));
const { useSeerr } = require("./useSeerr") as typeof import("./useSeerr");

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={
      new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 0 } },
      })
    }
  >
    {children}
  </QueryClientProvider>
);

beforeAll(() => {
  // The client asks its server's public settings; none is reachable here.
  const { SeerrApi } = require("./useSeerr");
  jest.spyOn(SeerrApi.prototype, "publicSettings").mockResolvedValue(null);
});

const setUser = (policy: object) =>
  getDefaultStore().set(userAtom, { Id: "user-1", Policy: policy } as never);

describe("useSeerr for a kids profile", () => {
  it("has a client for a grown-up profile", async () => {
    setUser({ MaxParentalRating: null });
    const { result } = await renderHook(() => useSeerr(), { wrapper });
    expect(result.current.seerrApi).toBeDefined();
  });

  it("has none for a kids profile, so no Seerr shows", async () => {
    setUser({ MaxParentalRating: 6 });
    const { result } = await renderHook(() => useSeerr(), { wrapper });
    expect(result.current.seerrApi).toBeUndefined();
  });
});
