import Foundation

/// AetherEngine releases a paused session's video once the app has been in the
/// background for its grace window (15 s), and leaves the rebuild to the host:
/// `needsForegroundVideoRestore`, then `reloadAtCurrentPosition()` before
/// `play()`. The host sent play() straight away, which did nothing on the
/// released session. On a Mac, pausing, swiping to another desktop and coming
/// back left a film that only a quality or audio track change (a reload) got
/// going again. These cases pin what a play press does.
@main
enum AetherResumeTests {
    static func expect(_ actual: AetherResume, _ expected: AetherResume, _ label: String) {
        precondition(actual == expected, "\(label): got \(actual), expected \(expected)")
    }

    static func main() {
        expect(AetherResume.onPlay(needsRestore: false, restoring: false),
               .play, "a live session plays at once")

        // The reported freeze: paused, the app in the background past the
        // grace window, then play.
        expect(AetherResume.onPlay(needsRestore: true, restoring: false),
               .restoreThenPlay, "a released session is rebuilt before it plays")

        // A second press while the rebuild runs starts no second rebuild.
        expect(AetherResume.onPlay(needsRestore: true, restoring: true),
               .playWhenRestored, "a press during the rebuild waits for it")
        expect(AetherResume.onPlay(needsRestore: false, restoring: true),
               .playWhenRestored, "a press as the rebuild ends still waits for it")

        print("AetherResumeTests passed")
    }
}
