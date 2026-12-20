package expo.modules.mpvplayer

import java.util.Collections
import java.util.concurrent.CountDownLatch
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MpvTransportQueueTest {
    private val worker: ExecutorService = Executors.newSingleThreadExecutor()
    private val queue = MpvTransportQueue(worker, warn = {})
    private val ran: MutableList<String> = Collections.synchronizedList(mutableListOf())

    @After fun tearDown() {
        worker.shutdownNow()
    }

    private fun drain() {
        val done = CountDownLatch(1)
        worker.execute { done.countDown() }
        assertTrue(done.await(5, TimeUnit.SECONDS))
    }

    // Upstream #2412: a pause or a seek from a remote key set the mpv property
    // on the UI thread, which waits for the player core. A core busy with a
    // 10-bit HEVC stream on a weak Android TV held it ~10 s, and Android
    // killed the app for not responding. The caller must not wait.
    @Test fun theCallerDoesNotWaitForTheCore() {
        val coreBusy = CountDownLatch(1)
        queue.submit { coreBusy.await(5, TimeUnit.SECONDS) }

        val startedAt = System.nanoTime()
        queue.submit { ran += "pause" }
        val waitedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedAt)

        assertTrue("submit waited $waitedMs ms", waitedMs < 500)
        coreBusy.countDown()
        drain()
        assertEquals(listOf("pause"), ran)
    }

    @Test fun commandsRunInTheOrderTheyWereAskedFor() {
        queue.submit { ran += "pause" }
        queue.submitForFile { ran += "seek 10" }
        queue.submit { ran += "play" }
        queue.submitForFile { ran += "seek 20" }
        drain()
        assertEquals(listOf("pause", "seek 10", "play", "seek 20"), ran)
    }

    // A seek is for the file it was asked on: still queued when the next file
    // loads, it would move that one to the old position.
    @Test fun aSeekStillQueuedForTheReplacedFileIsDropped() {
        val coreBusy = CountDownLatch(1)
        queue.submit { coreBusy.await(5, TimeUnit.SECONDS) }
        queue.submitForFile { ran += "seek 600" }
        queue.submit { ran += "mute" }

        queue.endForNextFile()
        queue.submitForFile { ran += "seek 5" }
        coreBusy.countDown()
        drain()

        // Mute and speed stay with the player, not the file: the renderer
        // keeps them for the next file and does not set them again.
        assertEquals(listOf("mute", "seek 5"), ran)
    }

    @Test fun aFailingCommandDoesNotStopTheOnesAfterIt() {
        queue.submit { throw IllegalStateException("core gone") }
        queue.submit { ran += "play" }
        drain()
        assertEquals(listOf("play"), ran)
    }

    // A file change that comes while a seek is being written waits for it, so
    // the old file's seek cannot land after the next file's loadfile.
    @Test fun theFileChangeWaitsForASeekUnderWay() {
        val writing = CountDownLatch(1)
        val letThrough = CountDownLatch(1)
        queue.submitForFile {
            writing.countDown()
            letThrough.await(5, TimeUnit.SECONDS)
            ran += "seek 600"
        }
        assertTrue(writing.await(5, TimeUnit.SECONDS))

        val change = Thread {
            queue.endForNextFile()
            ran += "loadfile"
        }
        change.start()
        Thread.sleep(50)
        letThrough.countDown()
        change.join(5_000)

        assertEquals(listOf("seek 600", "loadfile"), ran)
    }
}
