import type { SavedServer } from "@/utils/secureCredentials";
import { forgetAllServers } from "./forgetAllServers";

const server = (address: string): SavedServer =>
  ({ address, accounts: [] }) as unknown as SavedServer;

// Upstream #2525: "Clear all" in the server list only emptied the list, so
// every account's credential stayed in the keychain and its session kept
// running on the server.
describe("forgetAllServers", () => {
  test("forgets every saved server through the full removal", async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    await forgetAllServers([server("https://a"), server("https://b")], remove);
    expect(remove.mock.calls).toEqual([["https://a"], ["https://b"]]);
  });

  test("goes on past a server whose removal fails", async () => {
    const remove = jest
      .fn()
      .mockRejectedValueOnce(new Error("keychain"))
      .mockResolvedValue(undefined);
    await expect(
      forgetAllServers([server("https://a"), server("https://b")], remove),
    ).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledWith("https://b");
  });
});
