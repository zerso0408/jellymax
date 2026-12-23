import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import { CONTROLS_CONSTANTS } from "./constants";
import { usePointerRevealsControls } from "./usePointerRevealsControls";

/** Just enough of a page for the hook: mouse listeners, body, a modal query. */
const fakeDocument = () => {
  const listeners = new Map<string, (event: unknown) => void>();
  const doc = {
    modalOpen: false,
    body: { style: { cursor: "" } },
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
    querySelector: () => (doc.modalOpen ? {} : null),
    move: (overControls = false) =>
      listeners.get("mousemove")?.({
        target: { closest: () => (overControls ? {} : null) },
      }),
    listening: () => listeners.has("mousemove"),
  };
  return doc;
};

const globals = globalThis as { document?: unknown };
let doc: ReturnType<typeof fakeDocument>;

beforeEach(() => {
  jest.useFakeTimers();
  jest.replaceProperty(Platform, "OS", "web");
  doc = fakeDocument();
  globals.document = doc;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  delete globals.document;
});

const render = async (
  props: { showControls?: boolean; isPlaying?: boolean } = {},
) => {
  const setShowControls = jest.fn();
  const hideControls = jest.fn();
  const hook = await renderHook(() =>
    usePointerRevealsControls({
      showControls: props.showControls ?? false,
      isPlaying: props.isPlaying ?? true,
      setShowControls,
      hideControls,
    }),
  );
  return { ...hook, setShowControls, hideControls };
};

const idle = () =>
  jest.advanceTimersByTime(CONTROLS_CONSTANTS.POINTER_IDLE_HIDE_MS);

describe("usePointerRevealsControls", () => {
  it("brings the controls up on a move and takes them and the pointer away when still", async () => {
    const { setShowControls, hideControls } = await render();
    doc.move();
    expect(setShowControls).toHaveBeenCalledWith(true);
    idle();
    expect(hideControls).toHaveBeenCalled();
    expect(doc.body.style.cursor).toBe("none");
    doc.move();
    expect(doc.body.style.cursor).toBe("");
  });

  it("keeps them while paused, over a control, or under a menu", async () => {
    const paused = await render({ isPlaying: false });
    doc.move();
    idle();
    expect(paused.hideControls).not.toHaveBeenCalled();
    await paused.unmount();

    const over = await render();
    doc.move(true);
    idle();
    expect(over.hideControls).not.toHaveBeenCalled();
    await over.unmount();

    const menu = await render();
    doc.modalOpen = true;
    doc.move();
    idle();
    expect(menu.hideControls).not.toHaveBeenCalled();
  });

  it("lets go of the page when the player closes", async () => {
    const { unmount } = await render();
    doc.move();
    idle();
    await unmount();
    expect(doc.listening()).toBe(false);
    expect(doc.body.style.cursor).toBe("");
  });

  it("does nothing on the phones", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    const { setShowControls } = await render();
    doc.move();
    expect(setShowControls).not.toHaveBeenCalled();
  });
});
