import Foundation

// Upstream #1407: downloads live in Documents, which iOS backs up to iCloud, so
// every downloaded film filled the user's iCloud backup.
@main
enum BackupExclusionTests {
    static func isExcluded(_ url: URL) -> Bool {
        // A URL caches the resource values it read; ask the file system afresh.
        var fresh = url
        fresh.removeAllCachedResourceValues()
        return (try? fresh.resourceValues(forKeys: [.isExcludedFromBackupKey]))?
            .isExcludedFromBackup == true
    }

    static func main() throws {
        let root = FileManager.default.temporaryDirectory
            .appendingPathComponent("backup-exclusion-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }

        let file = root.appendingPathComponent("episode.mkv")
        try Data("video".utf8).write(to: file)
        precondition(!isExcluded(file), "a fresh file starts in the backup")
        precondition(BackupExclusion.exclude(file.path), "excluding an existing file succeeds")
        precondition(isExcluded(file), "the file is excluded from the backup")
        // Calling it again, as the launch sweep does, keeps it excluded.
        precondition(BackupExclusion.exclude(file.path))
        precondition(isExcluded(file))

        let directory = root.appendingPathComponent("trickplay", isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        precondition(BackupExclusion.exclude(directory.path), "a directory can be excluded")
        precondition(isExcluded(directory))

        // A path that is gone (a download deleted meanwhile) is reported, not thrown.
        precondition(!BackupExclusion.exclude(root.appendingPathComponent("missing").path))
        // A file:// URI as the JS side stores it works like a plain path.
        let other = root.appendingPathComponent("movie.mp4")
        try Data("video".utf8).write(to: other)
        precondition(BackupExclusion.exclude(other.absoluteString))
        precondition(isExcluded(other))

        print("BackupExclusionTests passed")
    }
}
