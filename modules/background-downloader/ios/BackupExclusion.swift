import Foundation

/// Keeps downloaded media out of the iCloud and computer backups. Downloads live in Documents,
/// which iOS backs up, so without this every downloaded film counted against the user's iCloud
/// storage (upstream #1407). The files can always be downloaded again, which is what Apple's
/// storage guidelines ask of anything kept out of the backup.
enum BackupExclusion {
    /// Marks `path` (a plain path or a `file://` URI, a file or a directory) as excluded.
    /// Answers false when it could not, a file that is gone included; never throws, since a
    /// download that stays in the backup is still a good download.
    @discardableResult
    static func exclude(_ path: String) -> Bool {
        var url = path.hasPrefix("file://")
            ? (URL(string: path) ?? URL(fileURLWithPath: path))
            : URL(fileURLWithPath: path)
        guard FileManager.default.fileExists(atPath: url.path) else { return false }
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        do {
            try url.setResourceValues(values)
            return true
        } catch {
            return false
        }
    }
}
