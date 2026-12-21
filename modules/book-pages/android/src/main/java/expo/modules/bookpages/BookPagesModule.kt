package expo.modules.bookpages

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

private class PdfOpenException(cause: Throwable?) :
  CodedException("ERR_PDF_OPEN", "The PDF could not be opened", cause)

private class ArchiveExtractException(cause: Throwable?) :
  CodedException("ERR_ARCHIVE_EXTRACT", "The comic archive could not be unpacked", cause)

private class PdfPageException(message: String) :
  CodedException("ERR_PDF_PAGE", message, null)

/**
 * PDF pages as images for the book reader, so a PDF reads in the same page
 * viewer as a comic. PdfRenderer allows one open page at a time and is not
 * thread safe, so every call holds the lock; the last document stays open,
 * as a reader turns pages of one book.
 */
class BookPagesModule : Module() {
  private val lock = Any()
  private var openPath: String? = null
  private var descriptor: ParcelFileDescriptor? = null
  private var renderer: PdfRenderer? = null

  private fun fileOf(path: String): File =
    if (path.startsWith("file://")) File(Uri.parse(path).path ?: path) else File(path)

  private fun closeLocked() {
    try {
      renderer?.close()
    } catch (_: Throwable) {
    }
    try {
      descriptor?.close()
    } catch (_: Throwable) {
    }
    renderer = null
    descriptor = null
    openPath = null
  }

  private fun rendererLocked(path: String): PdfRenderer {
    val current = renderer
    if (current != null && openPath == path) return current
    closeLocked()
    try {
      val fd = ParcelFileDescriptor.open(fileOf(path), ParcelFileDescriptor.MODE_READ_ONLY)
      descriptor = fd
      val opened = PdfRenderer(fd)
      renderer = opened
      openPath = path
      return opened
    } catch (error: Throwable) {
      closeLocked()
      throw PdfOpenException(error)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("BookPages")

    AsyncFunction("getPdfPageCount") { path: String ->
      synchronized(lock) { rendererLocked(path).pageCount }
    }

    // Renders one page, 0-based, `width` pixels wide, as a JPEG at `outPath`.
    AsyncFunction("renderPdfPage") { path: String, index: Int, width: Double, outPath: String ->
      synchronized(lock) {
        val pdf = rendererLocked(path)
        if (index < 0 || index >= pdf.pageCount) {
          throw PdfPageException("Page $index is not in the PDF")
        }
        pdf.openPage(index).use { page ->
          if (page.width <= 0 || page.height <= 0) {
            throw PdfPageException("Page $index has no size")
          }
          val scale = max(width, 1.0) / page.width
          val bitmapWidth = max((page.width * scale).roundToInt(), 1)
          val bitmapHeight = max((page.height * scale).roundToInt(), 1)
          val bitmap = Bitmap.createBitmap(bitmapWidth, bitmapHeight, Bitmap.Config.ARGB_8888)
          try {
            // PdfRenderer draws on transparency: a page with no background
            // would come out black in a JPEG.
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            val out = fileOf(outPath)
            out.parentFile?.mkdirs()
            val pending = File(out.parentFile, "${out.name}.part")
            FileOutputStream(pending).use { stream ->
              bitmap.compress(Bitmap.CompressFormat.JPEG, 90, stream)
            }
            if (!pending.renameTo(out)) {
              pending.copyTo(out, overwrite = true)
              pending.delete()
            }
            mapOf(
              "uri" to Uri.fromFile(out).toString(),
              "width" to bitmapWidth.toDouble(),
              "height" to bitmapHeight.toDouble(),
            )
          } finally {
            bitmap.recycle()
          }
        }
      }
    }

    Function("isArchiveExtractionAvailable") { true }

    // Unpacks a comic archive fflate cannot read (RAR, 7z) into `outDir`.
    AsyncFunction("extractComicArchive") { path: String, outDir: String ->
      try {
        ComicArchive.extractImages(fileOf(path), fileOf(outDir))
      } catch (error: Throwable) {
        throw ArchiveExtractException(error)
      }
    }

    // Lets go of the open document when the reader closes.
    Function("closePdf") {
      synchronized(lock) { closeLocked() }
    }

    OnDestroy {
      synchronized(lock) { closeLocked() }
    }
  }
}
