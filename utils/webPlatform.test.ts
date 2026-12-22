import { defineWebIsTV } from "./webPlatform";

describe("defineWebIsTV", () => {
  it("says no where the platform does not know", () => {
    const platform: { isTV?: boolean } = {};
    defineWebIsTV(platform);
    expect(platform.isTV).toBe(false);
  });

  it("leaves a platform's own answer", () => {
    const platform = { isTV: true };
    defineWebIsTV(platform);
    expect(platform.isTV).toBe(true);
  });
});
