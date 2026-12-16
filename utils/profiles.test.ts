import type { SavedServer } from "@/utils/secureCredentials";
import { findSavedServer, toProfiles } from "./profiles";

const MAX = "f137a2dd21bbc1b99aa5c0f6bf02a805";
const KIDS = "a656b907eb3a73532e40e44b968d0225";

const accounts = [
  {
    userId: MAX,
    username: "Max",
    securityType: "pin" as const,
    savedAt: 1,
    primaryImageTag: "old",
  },
  {
    userId: KIDS,
    username: "Kinder",
    securityType: "none" as const,
    savedAt: 2,
  },
];

describe("toProfiles", () => {
  it("lists the saved accounts in their order, the signed in one marked", () => {
    expect(
      toProfiles(accounts, { Id: KIDS, Name: "Kinder" }).map((profile) => [
        profile.name,
        profile.current,
        profile.security,
      ]),
    ).toEqual([
      ["Max", false, "pin"],
      ["Kinder", true, "none"],
    ]);
  });

  it("shows the signed in user's current avatar rather than the saved one", () => {
    const [max] = toProfiles(accounts, {
      Id: MAX,
      Name: "Max",
      PrimaryImageTag: "new",
    });
    expect(max.primaryImageTag).toBe("new");
  });

  it("puts a signed in user that is not saved first, marked unsaved", () => {
    const profiles = toProfiles(accounts.slice(1), {
      Id: MAX,
      Name: "Max",
      PrimaryImageTag: "tag",
    });
    expect(profiles[0]).toEqual({
      userId: MAX,
      name: "Max",
      primaryImageTag: "tag",
      security: "none",
      current: true,
      saved: false,
    });
    expect(profiles[1]).toEqual(expect.objectContaining({ saved: true }));
  });

  it("lists only the saved accounts with no one signed in", () => {
    expect(toProfiles(accounts, null).every((p) => !p.current)).toBe(true);
  });
});

describe("findSavedServer", () => {
  const servers = [
    { address: "http://a:8096", accounts: [] },
    { address: "http://b:8096", accounts: [] },
  ] as unknown as SavedServer[];

  it("finds the server the app signed in with", () => {
    expect(findSavedServer(servers, "http://b:8096")?.address).toBe(
      "http://b:8096",
    );
  });

  it("finds none for another address or none at all", () => {
    expect(findSavedServer(servers, "http://c:8096")).toBeUndefined();
    expect(findSavedServer(servers, undefined)).toBeUndefined();
  });
});
