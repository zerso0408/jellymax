import { audioPlayerKey } from "./useAudioPlayerKeys";

const press = (key: string, modifier = {}) =>
  audioPlayerKey({
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...modifier,
  });

test.each([
  [" ", "toggle"],
  ["ArrowLeft", "back"],
  ["ArrowRight", "forward"],
  ["m", "mute"],
  ["a", null],
])("the key %j does %s", (key, action) => {
  expect(press(key)).toBe(action);
});

test("leaves the browser's own shortcuts alone", () => {
  expect(press("ArrowLeft", { altKey: true })).toBeNull();
  expect(press("m", { ctrlKey: true })).toBeNull();
});
