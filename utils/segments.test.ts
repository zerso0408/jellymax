import { type SegmentBuckets, timelineSegments } from "./segments";

const range = (startTime: number, endTime: number) => ({
  startTime,
  endTime,
  text: "",
});
const buckets = (over: Partial<SegmentBuckets>): SegmentBuckets => ({
  introSegments: [],
  creditSegments: [],
  recapSegments: [],
  commercialSegments: [],
  previewSegments: [],
  ...over,
});

describe("timelineSegments", () => {
  test("places the intro and the credits as shares of the playing time", () => {
    const marked = timelineSegments(
      buckets({
        introSegments: [range(10, 30)],
        creditSegments: [range(80, 90)],
        recapSegments: [range(0, 10)],
      }),
      100_000,
    );

    expect(marked).toHaveLength(2);
    expect(marked[0].left).toBeCloseTo(0.1);
    expect(marked[0].width).toBeCloseTo(0.2);
    expect(marked[1].left).toBeCloseTo(0.8);
    expect(marked[1].width).toBeCloseTo(0.1);
  });

  // Reported ends lie past the file's own end often enough.
  test("ends a segment with the timeline", () => {
    const [credits] = timelineSegments(
      buckets({ creditSegments: [range(90, 130)] }),
      100_000,
    );
    expect(credits.left + credits.width).toBeCloseTo(1);
  });

  test("marks nothing without a length, a range or segments", () => {
    const intro = buckets({ introSegments: [range(10, 10)] });
    expect(timelineSegments(intro, 100_000)).toEqual([]);
    expect(
      timelineSegments(buckets({ introSegments: [range(1, 2)] }), 0),
    ).toEqual([]);
    expect(timelineSegments(undefined, 100_000)).toEqual([]);
  });
});
