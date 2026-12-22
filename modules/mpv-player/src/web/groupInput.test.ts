import type { GroupInput } from "../MpvPlayer.types";
import type { WebPlayerEngine } from "./engine";
import { withGroupInput } from "./groupInput";

const makeEngine = () =>
  ({
    play: jest.fn(async () => {}),
    pause: jest.fn(async () => {}),
    seekTo: jest.fn(async () => {}),
    seekBy: jest.fn(async () => {}),
    getCurrentPosition: jest.fn(async () => 40.5),
  }) as unknown as jest.Mocked<WebPlayerEngine>;

const makeGroup = () => ({
  play: jest.fn(),
  pause: jest.fn(),
  seek: jest.fn(),
});

const pressAll = async (engine: WebPlayerEngine) => {
  await engine.play();
  await engine.pause();
  await engine.seekTo(12);
  await engine.seekBy(-15);
};

test("outside a group the keys drive the player", async () => {
  const engine = makeEngine();
  await pressAll(withGroupInput(engine, () => undefined));
  expect(engine.play).toHaveBeenCalledTimes(1);
  expect(engine.pause).toHaveBeenCalledTimes(1);
  expect(engine.seekTo).toHaveBeenCalledWith(12);
  expect(engine.seekBy).toHaveBeenCalledWith(-15);
});

test("in a group they ask the group and leave the player alone", async () => {
  const engine = makeEngine();
  const group = makeGroup();
  await pressAll(withGroupInput(engine, () => group as GroupInput));
  expect(group.play).toHaveBeenCalledTimes(1);
  expect(group.pause).toHaveBeenCalledTimes(1);
  // In ms, the second one from where the player is.
  expect(group.seek.mock.calls).toEqual([[12_000], [25_500]]);
  for (const call of [engine.play, engine.pause, engine.seekTo, engine.seekBy])
    expect(call).not.toHaveBeenCalled();
});

test("a skip back past the start asks for the start", async () => {
  const group = makeGroup();
  await withGroupInput(makeEngine(), () => group as GroupInput).seekBy(-60);
  expect(group.seek).toHaveBeenCalledWith(0);
});
