package expo.modules.bookpages

import android.net.Uri
import com.github.junrar.Archive
import org.apache.commons.compress.archivers.sevenz.SevenZFile
import java.io.File
import java.io.FileInputStream
import java.io.InputStream

/**
 * RAR and 7z comics, the archives fflate cannot read: junrar for RAR (up to
 * RAR 4; RAR 5 it refuses) and Commons Compress for 7z. Every image goes to
 * `outDir` as "n.ext", never under the archive's own path, which could point
 * anywhere; solid archives decode front to back, so all in one pass.
 */
internal object ComicArchive {
  private val imageExtensions = setOf("jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "heic")

  private fun imageExtension(name: String): String? {
    val ext = name.substringAfterLast('.', "").lowercase()
    if (ext !in imageExtensions) return null
    return if (ext == "jpeg") "jpg" else ext
  }

  fun extractImages(source: File, outDir: File): List<Map<String, String>> {
    outDir.mkdirs()
    val magic = ByteArray(6)
    FileInputStream(source).use { it.read(magic) }
    val pages = mutableListOf<Map<String, String>>()
    fun write(name: String, input: InputStream) {
      val ext = imageExtension(name) ?: return
      val out = File(outDir, "${pages.size}.$ext")
      out.outputStream().use { input.copyTo(it) }
      pages.add(mapOf("name" to name, "uri" to Uri.fromFile(out).toString()))
    }
    when {
      magic[0] == 0x52.toByte() && magic[1] == 0x61.toByte() ->
        Archive(source).use { rar ->
          for (header in rar.fileHeaders) {
            if (header.isDirectory) continue
            if (imageExtension(header.fileName) == null) continue
            rar.getInputStream(header).use { write(header.fileName.replace('\\', '/'), it) }
          }
        }
      magic[0] == 0x37.toByte() && magic[1] == 0x7a.toByte() ->
        SevenZFile.builder().setFile(source).get().use { sevenZ ->
          var entry = sevenZ.nextEntry
          while (entry != null) {
            if (!entry.isDirectory && imageExtension(entry.name) != null) {
              write(entry.name, sevenZ.getInputStream(entry))
            }
            entry = sevenZ.nextEntry
          }
        }
      else -> throw IllegalArgumentException("Not a RAR or 7z archive")
    }
    return pages
  }
}
