import Foundation

/**
 * RAR, 7z and the other comic archives fflate cannot read, unpacked with the
 * system's libarchive. Looked up at run time: the SDK ships the library but
 * no headers, and the device stub names only arm64e, so a link-time
 * dependency would not build for arm64.
 */
enum ComicArchive {
  private typealias New = @convention(c) () -> OpaquePointer?
  private typealias Support = @convention(c) (OpaquePointer?) -> Int32
  private typealias OpenFile = @convention(c) (OpaquePointer?, UnsafePointer<CChar>, Int) -> Int32
  private typealias NextHeader = @convention(c) (OpaquePointer?, UnsafeMutablePointer<OpaquePointer?>) -> Int32
  private typealias ReadData = @convention(c) (OpaquePointer?, UnsafeMutableRawPointer, Int) -> Int
  private typealias EntryName = @convention(c) (OpaquePointer?) -> UnsafePointer<CChar>?
  private typealias EntryType = @convention(c) (OpaquePointer?) -> UInt32

  private struct Library {
    let new: New
    let supportFormats: Support
    let supportFilters: Support
    let open: OpenFile
    let next: NextHeader
    let read: ReadData
    let skip: Support
    let free: Support
    let pathname: EntryName
    let pathnameUTF8: EntryName?
    let filetype: EntryType
  }

  private static let library: Library? = {
    guard let handle = dlopen("/usr/lib/libarchive.2.dylib", RTLD_NOW) else { return nil }
    func symbol<T>(_ name: String, _: T.Type) -> T? {
      guard let pointer = dlsym(handle, name) else { return nil }
      return unsafeBitCast(pointer, to: T.self)
    }
    guard
      let new = symbol("archive_read_new", New.self),
      let formats = symbol("archive_read_support_format_all", Support.self),
      let filters = symbol("archive_read_support_filter_all", Support.self),
      let open = symbol("archive_read_open_filename", OpenFile.self),
      let next = symbol("archive_read_next_header", NextHeader.self),
      let read = symbol("archive_read_data", ReadData.self),
      let skip = symbol("archive_read_data_skip", Support.self),
      let free = symbol("archive_read_free", Support.self),
      let pathname = symbol("archive_entry_pathname", EntryName.self),
      let filetype = symbol("archive_entry_filetype", EntryType.self)
    else { return nil }
    return Library(
      new: new, supportFormats: formats, supportFilters: filters, open: open,
      next: next, read: read, skip: skip, free: free, pathname: pathname,
      pathnameUTF8: symbol("archive_entry_pathname_utf8", EntryName.self),
      filetype: filetype
    )
  }()

  static var isAvailable: Bool { library != nil }

  private static let ARCHIVE_OK: Int32 = 0
  private static let ARCHIVE_EOF: Int32 = 1
  private static let ARCHIVE_WARN: Int32 = -20
  private static let AE_IFREG: UInt32 = 0o100000

  struct Failure: Error {}

  /**
   * Writes every image of the archive at `path` into `outDir`, the n-th as
   * "n.ext" (never the archive's own path, which could point anywhere), and
   * answers each one's name in the archive with the file it went to.
   * Solid RAR and 7z decode front to back, so all of it goes in one pass.
   */
  static func extractImages(path: String, outDir: URL) throws -> [[String: String]] {
    guard let lib = library, let archive = lib.new() else { throw Failure() }
    defer { _ = lib.free(archive) }
    _ = lib.supportFormats(archive)
    _ = lib.supportFilters(archive)
    guard lib.open(archive, path, 1 << 16) == ARCHIVE_OK else { throw Failure() }
    try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

    var pages: [[String: String]] = []
    var entry: OpaquePointer?
    let buffer = UnsafeMutableRawPointer.allocate(byteCount: 1 << 16, alignment: 1)
    defer { buffer.deallocate() }
    while true {
      let status = lib.next(archive, &entry)
      if status == ARCHIVE_EOF { break }
      guard status == ARCHIVE_OK || status == ARCHIVE_WARN else { throw Failure() }
      let raw = lib.pathnameUTF8?(entry) ?? lib.pathname(entry)
      guard lib.filetype(entry) == AE_IFREG, let raw, let ext = imageExtension(String(cString: raw)) else {
        _ = lib.skip(archive)
        continue
      }
      let name = String(cString: raw)
      let out = outDir.appendingPathComponent("\(pages.count).\(ext)")
      FileManager.default.createFile(atPath: out.path, contents: nil)
      guard let handle = try? FileHandle(forWritingTo: out) else { throw Failure() }
      defer { try? handle.close() }
      while true {
        let read = lib.read(archive, buffer, 1 << 16)
        if read == 0 { break }
        guard read > 0 else { throw Failure() }
        handle.write(Data(bytes: buffer, count: read))
      }
      pages.append(["name": name, "uri": out.absoluteString])
    }
    return pages
  }

  private static let imageExtensions: Set<String> = [
    "jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "heic",
  ]

  private static func imageExtension(_ name: String) -> String? {
    let ext = (name as NSString).pathExtension.lowercased()
    guard imageExtensions.contains(ext) else { return nil }
    return ext == "jpeg" ? "jpg" : ext
  }
}
