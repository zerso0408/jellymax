/** The part of a media element's `buffered` read here. */
type Ranges = {
  length: number;
  start: (index: number) => number;
  end: (index: number) => number;
};

/**
 * Seconds buffered ahead of `position`: the end of the range it is in, less
 * the position. Mpv's `demuxer-cache-duration` says the same, and the
 * player's bar draws it.
 */
export const bufferedAhead = (buffered: Ranges, position: number): number => {
  for (let index = 0; index < buffered.length; index++) {
    // A small gap is the element rounding, not a hole in the buffer.
    if (
      buffered.start(index) <= position + 0.25 &&
      position <= buffered.end(index)
    ) {
      return Math.max(0, buffered.end(index) - position);
    }
  }
  return 0;
};
