import { installIdleCallback } from "./webIdleCallback";

type Scope = Parameters<typeof installIdleCallback>[0] & {
  requestIdleCallback?: (callback: IdleRequestCallback) => unknown;
  cancelIdleCallback?: (handle: unknown) => void;
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("installIdleCallback", () => {
  // Safari has none: the item page's cast list threw on open.
  it("gives a page without one a timer that runs the work", () => {
    const scope: Scope = {};
    installIdleCallback(scope);
    const work = jest.fn();
    scope.requestIdleCallback?.(work);
    jest.runAllTimers();
    expect(work).toHaveBeenCalledWith(
      expect.objectContaining({ didTimeout: false }),
    );
  });

  it("cancels work not yet run", () => {
    const scope: Scope = {};
    installIdleCallback(scope);
    const work = jest.fn();
    scope.cancelIdleCallback?.(scope.requestIdleCallback?.(work));
    jest.runAllTimers();
    expect(work).not.toHaveBeenCalled();
  });

  it("keeps the browser's own", () => {
    const own = jest.fn();
    const scope: Scope = { requestIdleCallback: own };
    installIdleCallback(scope);
    expect(scope.requestIdleCallback).toBe(own);
  });
});
