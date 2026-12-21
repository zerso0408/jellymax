import ExpoModulesCore
#if os(iOS)
import PDFKit
import UIKit
#endif

private final class PdfOpenException: Exception {
  override var reason: String { "The PDF could not be opened" }
}

private final class PdfPageException: Exception {
  override var reason: String { "The PDF page could not be rendered" }
}

private final class ArchiveExtractException: Exception {
  override var reason: String { "The comic archive could not be unpacked" }
}

private final class PdfUnavailableException: Exception {
  override var reason: String { "PDF rendering is not available on this platform" }
}

/**
 * PDF pages as images for the book reader, so a PDF reads in the same page
 * viewer as a comic. The last document stays open: a reader turns pages of
 * one book, and opening it per page would parse the whole file each time.
 */
public class BookPagesModule: Module {
  private static func fileURL(_ path: String) -> URL {
    if path.hasPrefix("file://"), let url = URL(string: path) {
      return url
    }
    return URL(fileURLWithPath: path)
  }

  #if os(iOS)
  private let lock = NSLock()
  private var openPath: String?
  private var openDocument: PDFDocument?

  private func document(_ path: String) throws -> PDFDocument {
    lock.lock()
    defer { lock.unlock() }
    if openPath == path, let document = openDocument {
      return document
    }
    guard let document = PDFDocument(url: BookPagesModule.fileURL(path)) else {
      throw PdfOpenException()
    }
    openPath = path
    openDocument = document
    return document
  }
  #endif

  public func definition() -> ModuleDefinition {
    Name("BookPages")

    AsyncFunction("getPdfPageCount") { (path: String) -> Int in
      #if os(iOS)
      return try self.document(path).pageCount
      #else
      throw PdfUnavailableException()
      #endif
    }

    // Renders one page, 0-based, `width` pixels wide, as a JPEG at `outPath`.
    AsyncFunction("renderPdfPage") { (path: String, index: Int, width: Double, outPath: String) -> [String: Any] in
      #if os(iOS)
      let document = try self.document(path)
      guard index >= 0, index < document.pageCount, let page = document.page(at: index) else {
        throw PdfPageException()
      }
      let bounds = page.bounds(for: .mediaBox)
      // A page turned a quarter is as wide as it is high unturned.
      let turned = abs(page.rotation) % 180 == 90
      let pageWidth = turned ? bounds.height : bounds.width
      let pageHeight = turned ? bounds.width : bounds.height
      guard pageWidth > 0, pageHeight > 0 else { throw PdfPageException() }
      let scale = max(width, 1) / pageWidth
      let size = CGSize(width: (pageWidth * scale).rounded(), height: (pageHeight * scale).rounded())
      // Drawn at one pixel a point: thumbnail(of:for:) would render at the
      // screen's scale, three times the pixels asked for on most iPhones.
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true
      let image = UIGraphicsImageRenderer(size: size, format: format).image { context in
        UIColor.white.setFill()
        context.fill(CGRect(origin: .zero, size: size))
        let cg = context.cgContext
        // PDF space grows upwards; draw(with:to:) applies the page's rotation.
        cg.translateBy(x: 0, y: size.height)
        cg.scaleBy(x: scale, y: -scale)
        page.draw(with: .mediaBox, to: cg)
      }
      guard let data = image.jpegData(compressionQuality: 0.9) else {
        throw PdfPageException()
      }
      let outURL = BookPagesModule.fileURL(outPath)
      try FileManager.default.createDirectory(
        at: outURL.deletingLastPathComponent(),
        withIntermediateDirectories: true
      )
      try data.write(to: outURL, options: .atomic)
      return [
        "uri": outURL.absoluteString,
        "width": Double(image.size.width * image.scale),
        "height": Double(image.size.height * image.scale),
      ]
      #else
      throw PdfUnavailableException()
      #endif
    }

    Function("isArchiveExtractionAvailable") { () -> Bool in
      ComicArchive.isAvailable
    }

    // Unpacks a comic archive fflate cannot read (RAR, 7z) into `outDir`.
    AsyncFunction("extractComicArchive") { (path: String, outDir: String) -> [[String: String]] in
      do {
        return try ComicArchive.extractImages(
          path: BookPagesModule.fileURL(path).path,
          outDir: BookPagesModule.fileURL(outDir)
        )
      } catch {
        throw ArchiveExtractException()
      }
    }

    // Lets go of the open document when the reader closes.
    Function("closePdf") {
      #if os(iOS)
      self.lock.lock()
      self.openPath = nil
      self.openDocument = nil
      self.lock.unlock()
      #endif
    }
  }
}
