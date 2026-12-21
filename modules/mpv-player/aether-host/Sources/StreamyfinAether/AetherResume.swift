/// What a play press does to an AetherEngine session.
///
/// A paused session left in the background past the engine's grace window has
/// its video released, and the engine leaves the rebuild to the host: it must
/// reload at the current position before play(), which otherwise does nothing.
/// On a Mac, switching to another desktop is such a background.
enum AetherResume: Equatable {
    /// The session is live: play.
    case play
    /// The session was released: rebuild it at its position, then play.
    case restoreThenPlay
    /// A rebuild runs: it plays once it is done, unless a pause comes first.
    case playWhenRestored

    static func onPlay(needsRestore: Bool, restoring: Bool) -> AetherResume {
        if restoring { return .playWhenRestored }
        return needsRestore ? .restoreThenPlay : .play
    }
}
