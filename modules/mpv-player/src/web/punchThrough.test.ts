import { PLAYER_SCREEN_TEST_ID, punchThrough } from "./punchThrough";

type Node = {
  name: string;
  style: Record<string, string>;
  dataset: Record<string, string>;
  parentElement: Node | null;
  children: Node[];
  ownerDocument: { body: Node; documentElement: Node };
};

/** A page as react-native-web lays the player out, without a DOM. */
const page = () => {
  const make = (name: string, parent: Node | null, testid?: string): Node => {
    const node: Node = {
      name,
      style: { backgroundColor: "black", backgroundImage: "", visibility: "" },
      dataset: testid ? { testid } : {},
      parentElement: parent,
      children: [],
      ownerDocument: undefined as never,
    };
    parent?.children.push(node);
    return node;
  };
  const html = make("html", null);
  const body = make("body", html);
  const root = make("root", body);
  const dialogs = make("dialogs", body);
  const stack = make("stack", root);
  const homeScreen = make("home", stack);
  const tabBar = make("tabs", root);
  const playerScreen = make("player", stack, PLAYER_SCREEN_TEST_ID);
  const videoBox = make("videoBox", playerScreen);
  const controls = make("controls", playerScreen);
  const hole = make("hole", videoBox);
  const doc = { body, documentElement: html };
  for (const node of [
    html,
    body,
    root,
    dialogs,
    stack,
    homeScreen,
    tabBar,
    playerScreen,
    videoBox,
    controls,
    hole,
  ]) {
    node.ownerDocument = doc;
  }
  return {
    html,
    body,
    root,
    dialogs,
    stack,
    homeScreen,
    tabBar,
    playerScreen,
    videoBox,
    controls,
    hole,
  };
};

describe("punchThrough", () => {
  it("clears every background between the video and the window", () => {
    const p = page();
    punchThrough(p.hole as unknown as HTMLElement);
    for (const node of [
      p.videoBox,
      p.playerScreen,
      p.stack,
      p.root,
      p.body,
      p.html,
    ]) {
      expect(node.style.backgroundColor).toBe("transparent");
    }
  });

  // The screens under the player and the tab bar would show over mpv's
  // picture; the controls, inside the player screen, stay.
  it("hides what is on the page beside the player, not its controls", () => {
    const p = page();
    punchThrough(p.hole as unknown as HTMLElement);
    expect(p.homeScreen.style.visibility).toBe("hidden");
    expect(p.tabBar.style.visibility).toBe("hidden");
    expect(p.controls.style.visibility).toBe("");
    // Menus and dialogs open over the player.
    expect(p.dialogs.style.visibility).toBe("");
  });

  it("puts it all back when the player closes", () => {
    const p = page();
    const restore = punchThrough(p.hole as unknown as HTMLElement);
    restore();
    expect(p.root.style.backgroundColor).toBe("black");
    expect(p.html.style.backgroundColor).toBe("black");
    expect(p.homeScreen.style.visibility).toBe("");
  });
});
